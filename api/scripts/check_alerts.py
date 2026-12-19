"""Fiyat alarmı kontrolü (arka plan işi, Faz 9): fiyatı hedefin altına düşen ürünler için Expo Push bildirimi gönderir.

Akış:
  1. Veritabanındaki `claim_due_price_alerts()` fonksiyonu TEK sorguda (toplu) şunları bulur ve "sahiplenir":
     etkin alarm + kullanıcının push token'ı var + en düşük GÜNCEL fiyat ≤ hedef + son 24 saatte bildirim yok.
     Eski ("güncel olmayabilir") fiyat bildirim tetiklemez. Aynı ürün için günde en fazla 1 bildirim.
  2. Bildirimler Expo Push API'ye 100'erli gruplar hâlinde gönderilir.
  3. Expo "DeviceNotRegistered" derse (uygulama silinmiş / izin kapatılmış) token temizlenir.
     Başka bir hata olursa alarmın sahiplenmesi geri alınır → bir sonraki turda tekrar denenir.

Sunucu kullanıcı tablolarını doğrudan OKUYAMAZ; yalnızca migration 20261221100000'deki 3 dar fonksiyonu çağırır.
Bildirimin hesaplanması telefonda değil sunucuda yapılır → uygulama pil tüketmez.
Kullanıcı isteği sırasında ÇALIŞMAZ. Fiyat güncelleme işi (scripts.update_prices) fiyat yazınca bunu da çalıştırır.

Çalıştırma (api/):
  python -m scripts.check_alerts             # bildirimleri gönderir
  python -m scripts.check_alerts --dry-run   # yalnızca ayarları kontrol eder; alarm sahiplenmez, bildirim göndermez
Gerekli: api/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY. İsteğe bağlı: EXPO_ACCESS_TOKEN.
"""

import argparse
import logging
import sys
from dataclasses import dataclass
from decimal import Decimal
from typing import Any, Protocol

import httpx

from app.config import Settings, get_settings, supabase_headers

log = logging.getLogger("altivia.alerts")

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
EXPO_BATCH = 100  # Expo tek istekte en çok 100 bildirim kabul eder
ANDROID_CHANNEL = "fiyat-alarmi"  # mobil uygulama bu kanalı oluşturur (lib/notifications.ts)
MAX_NAME = 80


@dataclass(frozen=True)
class DueAlert:
    alert_id: str
    product_id: str
    product_name: str
    target_price: Decimal
    current_price: Decimal
    store_name: str
    is_demo: bool
    push_token: str

    @classmethod
    def from_row(cls, row: dict[str, Any]) -> "DueAlert":
        return cls(
            alert_id=str(row["alert_id"]),
            product_id=str(row["product_id"]),
            product_name=str(row["product_name"]),
            target_price=Decimal(str(row["target_price"])),
            current_price=Decimal(str(row["current_price"])),
            store_name=str(row["store_name"]),
            is_demo=bool(row["is_demo"]),
            push_token=str(row["push_token"]),
        )


# --------------------------------------------------------------------------- veritabanı arayüzü
class AlertStore(Protocol):
    def claim_due(self, limit: int) -> list[DueAlert]: ...
    def unclaim(self, alert_ids: list[str]) -> None: ...
    def clear_tokens(self, tokens: list[str]) -> None: ...


class SupabaseAlertStore:
    """PostgREST RPC üzerinden (service anahtarıyla)."""

    def __init__(self, settings: Settings):
        if not (settings.supabase_url and settings.supabase_service_role_key):
            raise SystemExit("api/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY olmalı.")
        self._base = settings.supabase_url.rstrip("/") + "/rest/v1/rpc"
        self._client = httpx.Client(timeout=30, headers=supabase_headers(settings.supabase_service_role_key))

    def _rpc(self, name: str, body: dict[str, Any]) -> Any:
        res = self._client.post(f"{self._base}/{name}", json=body)
        res.raise_for_status()
        return res.json() if res.content else None

    def claim_due(self, limit: int) -> list[DueAlert]:
        return [DueAlert.from_row(r) for r in self._rpc("claim_due_price_alerts", {"p_limit": limit}) or []]

    def unclaim(self, alert_ids: list[str]) -> None:
        if alert_ids:
            self._rpc("unclaim_price_alerts", {"p_ids": alert_ids})

    def clear_tokens(self, tokens: list[str]) -> None:
        if tokens:
            self._rpc("clear_push_tokens", {"p_tokens": tokens})


# --------------------------------------------------------------------------- Expo Push
class PushSender(Protocol):
    def send(self, messages: list[dict[str, Any]]) -> list[dict[str, Any]]: ...


class ExpoPushSender:
    def __init__(self, access_token: str | None = None):
        headers = {"Accept": "application/json", "Content-Type": "application/json"}
        if access_token:
            headers["Authorization"] = f"Bearer {access_token}"
        self._client = httpx.Client(timeout=30, headers=headers)

    def send(self, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        res = self._client.post(EXPO_PUSH_URL, json=messages)
        res.raise_for_status()
        tickets = res.json().get("data")
        if not isinstance(tickets, list) or len(tickets) != len(messages):
            raise ValueError("Expo cevabı beklenen biçimde değil")
        return tickets


# --------------------------------------------------------------------------- mesaj
def format_price(value: Decimal) -> str:
    """24999 → '24.999 TL' (mobildeki formatPrice ile aynı)."""
    return f"{int(value.quantize(Decimal('1'))):,}".replace(",", ".") + " TL"


def build_message(alert: DueAlert) -> dict[str, Any]:
    name = alert.product_name if len(alert.product_name) <= MAX_NAME else alert.product_name[: MAX_NAME - 1] + "…"
    body = (
        f"{name} hedef fiyatının altına düştü: {format_price(alert.current_price)} ({alert.store_name}). "
        f"Hedefin: {format_price(alert.target_price)}."
    )
    if alert.is_demo:
        body += " Demo veri: gerçek bir mağaza fiyatı değildir."
    return {
        "to": alert.push_token,
        "title": "Fiyat alarmı",
        "body": body,
        "data": {"productId": alert.product_id, "type": "price-alert"},
        "sound": "default",
        "priority": "high",
        "channelId": ANDROID_CHANNEL,
    }


def mask_token(token: str) -> str:
    """Kayıtlara token'ın tamamı yazılmaz."""
    return token[:22] + "…" if len(token) > 22 else "…"


@dataclass
class CheckResult:
    claimed: int = 0
    sent: int = 0
    failed: int = 0
    tokens_cleared: int = 0


# --------------------------------------------------------------------------- iş
def run_check(db: AlertStore, sender: PushSender, *, limit: int = 500) -> CheckResult:
    result = CheckResult()
    alerts = db.claim_due(limit)
    result.claimed = len(alerts)
    for i in range(0, len(alerts), EXPO_BATCH):
        batch = alerts[i : i + EXPO_BATCH]
        try:
            tickets = sender.send([build_message(a) for a in batch])
        except Exception as exc:  # ağ / Expo hatası: bu gruptakiler bir sonraki turda tekrar denenir
            log.warning("Expo isteği başarısız (%s); %d alarm sonraki tura bırakıldı", type(exc).__name__, len(batch))
            db.unclaim([a.alert_id for a in batch])
            result.failed += len(batch)
            continue
        retry: list[str] = []
        dead: list[str] = []
        for alert, ticket in zip(batch, tickets, strict=True):
            if ticket.get("status") == "ok":
                result.sent += 1
                continue
            result.failed += 1
            error = (ticket.get("details") or {}).get("error")
            log.warning("Bildirim gönderilemedi (%s) → %s", error or "bilinmeyen", mask_token(alert.push_token))
            if error == "DeviceNotRegistered":
                dead.append(alert.push_token)
            else:
                retry.append(alert.alert_id)
        db.unclaim(retry)
        unique_dead = sorted(set(dead))
        db.clear_tokens(unique_dead)
        result.tokens_cleared += len(unique_dead)
    return result


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description="Fiyat alarmlarını kontrol eder ve bildirim gönderir.")
    parser.add_argument("--limit", type=int, default=500, help="bir turda en çok kaç alarm (varsayılan 500)")
    parser.add_argument("--dry-run", action="store_true", help="yalnızca ayarları kontrol et, hiçbir şey gönderme")
    args = parser.parse_args(argv)

    settings = get_settings()
    db = SupabaseAlertStore(settings)
    if args.dry_run:
        log.info("Ayarlar tamam. --dry-run: alarm sahiplenilmedi, bildirim gönderilmedi.")
        return 0
    result = run_check(db, ExpoPushSender(settings.expo_access_token), limit=args.limit)
    log.info(
        "Fiyat alarmı: %d hazır, %d bildirim gönderildi, %d başarısız, %d geçersiz cihaz temizlendi",
        result.claimed,
        result.sent,
        result.failed,
        result.tokens_cleared,
    )
    return 1 if result.failed and not result.sent else 0


if __name__ == "__main__":
    sys.exit(main())
