"""Fiyat güncelleme işi (arka plan): izinli kaynaklardan fiyatları alır, eşleştirir, `offers`'a ekler.

Akış (her kaynak için):
  1. Mağaza veritabanında var mı, aktif mi, demo/canlı türü kaynağa uyuyor mu?
  2. Son turdan beri kaynağın en kısa aralığı (ör. 6 saat) geçti mi? Geçmediyse atlanır (istek sınırına saygı).
  3. Katalogdaki her ürün için kaynağa sorulur (istekler arasında bekleme), gelen kayıtlar:
     kontrol edilir (fiyat, para birimi, link alan adı, zaman) → GTIN / model kodu ile eşleştirilir → eşleşmeyen yazılmaz.
  4. Eşleşen fiyatlar YENİ satır olarak eklenir; eski fiyatlar silinmez (fiyat geçmişi).
  5. Tur sonucu `source_runs` ve `stores.last_*` sütunlarına yazılır. Hata olursa eski fiyatlar yerinde kalır ve
     `current_offers.is_stale` onları "güncel olmayabilir" olarak işaretler.
  6. Fiyat değiştiyse F/P puanları yeniden hesaplanır (scripts.score_products) ve fiyat alarmları
     kontrol edilir (scripts.check_alerts, Faz 9).

Kullanıcı isteği sırasında ÇALIŞMAZ. Zamanlama: README → "Fiyat güncelleme".

Çalıştırma (api/):
  python -m scripts.update_prices                    # sources.json'daki canlı kaynaklar
  python -m scripts.update_prices --source demo      # demo mağazaların fiyatlarını yenile (altyapı denemesi)
  python -m scripts.update_prices --dry-run          # hiçbir şey yazmaz, ne yazacağını söyler
Gerekli: api/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY.
"""

import argparse
import json
import logging
import re
import sys
from dataclasses import dataclass
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any, Protocol

import httpx

from app.config import Settings, get_settings, supabase_headers
from sources.base import (
    FetchStats,
    ProductRef,
    RateLimited,
    RateLimiter,
    Source,
    SourceConfigError,
    SourceError,
    offer_problem,
)
from sources.demo import BaseOffer, DemoSource
from sources.feed import FeedConfig, FeedSource
from sources.matching import find_product

log = logging.getLogger("altivia.prices")

PAGE = 500
MAX_CONSECUTIVE_FAILURES = 3


# --------------------------------------------------------------------------- veritabanı arayüzü
class PriceStore(Protocol):
    def stores(self) -> dict[str, dict[str, Any]]: ...
    def products(self) -> list[ProductRef]: ...
    def base_offers(self, store_id: str) -> dict[str, BaseOffer]: ...
    def start_run(self, store_id: str, source: str) -> int: ...
    def finish_run(self, run_id: int, status: str, stats: FetchStats, error: str | None) -> None: ...
    def insert_offers(self, rows: list[dict[str, Any]]) -> None: ...
    def set_store_status(self, store_id: str, status: str, run_at: datetime) -> None: ...


class SupabasePriceStore:
    """PostgREST üzerinden (service anahtarıyla). Yazma izinleri migration 20261220100000'de sınırlı:
    offers'a yalnızca ekleme, stores'ta yalnızca durum sütunları, source_runs."""

    def __init__(self, settings: Settings):
        if not (settings.supabase_url and settings.supabase_service_role_key):
            raise SystemExit("api/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY olmalı.")
        self._base = settings.supabase_url.rstrip("/") + "/rest/v1"
        self._client = httpx.Client(timeout=30, headers=supabase_headers(settings.supabase_service_role_key))

    def _get(self, path: str, params: dict[str, str]) -> list[dict[str, Any]]:
        res = self._client.get(f"{self._base}/{path}", params=params)
        res.raise_for_status()
        return res.json()

    def stores(self) -> dict[str, dict[str, Any]]:
        rows = self._get("stores", {"select": "id,name,domain,source_type,is_active,last_run_at"})
        return {r["domain"].lower(): r for r in rows}

    def products(self) -> list[ProductRef]:
        out: list[ProductRef] = []
        offset = 0
        while True:
            rows = self._get(
                "products",
                {
                    "select": "id,brand,model_name,model_code,variant,gtin",
                    "order": "id",
                    "limit": str(PAGE),
                    "offset": str(offset),
                },
            )
            out += [
                ProductRef(
                    id=str(r["id"]),
                    brand=r["brand"],
                    model_name=r["model_name"],
                    model_code=r.get("model_code"),
                    variant=r.get("variant"),
                    gtin=r.get("gtin"),
                )
                for r in rows
            ]
            if len(rows) < PAGE:
                return out
            offset += PAGE

    def base_offers(self, store_id: str) -> dict[str, BaseOffer]:
        rows = self._get(
            "current_offers",
            {"select": "product_id,price,currency,url", "store_id": f"eq.{store_id}", "is_demo": "is.true"},
        )
        return {
            str(r["product_id"]): BaseOffer(Decimal(str(r["price"])), r["currency"], r["url"]) for r in rows
        }

    def start_run(self, store_id: str, source: str) -> int:
        res = self._client.post(
            f"{self._base}/source_runs",
            json={"store_id": store_id, "source": source},
            headers={"Prefer": "return=representation"},
            params={"select": "id"},
        )
        res.raise_for_status()
        return int(res.json()[0]["id"])

    def finish_run(self, run_id: int, status: str, stats: FetchStats, error: str | None) -> None:
        res = self._client.patch(
            f"{self._base}/source_runs",
            params={"id": f"eq.{run_id}"},
            json={
                "finished_at": datetime.now(UTC).isoformat(),
                "status": status,
                "requests": stats.requests,
                "offers_written": stats.offers_written,
                "unmatched": stats.unmatched,
                "error": error,
            },
            headers={"Prefer": "return=minimal"},
        )
        res.raise_for_status()

    def insert_offers(self, rows: list[dict[str, Any]]) -> None:
        for i in range(0, len(rows), PAGE):
            res = self._client.post(
                f"{self._base}/offers", json=rows[i : i + PAGE], headers={"Prefer": "return=minimal"}
            )
            res.raise_for_status()

    def set_store_status(self, store_id: str, status: str, run_at: datetime) -> None:
        body: dict[str, Any] = {"last_run_at": run_at.isoformat(), "last_status": status}
        if status != "error":
            body["last_success_at"] = run_at.isoformat()
        res = self._client.patch(
            f"{self._base}/stores",
            params={"id": f"eq.{store_id}"},
            json=body,
            headers={"Prefer": "return=minimal"},
        )
        res.raise_for_status()


# --------------------------------------------------------------------------- yardımcılar
_URL = re.compile(r"https?://[^\s'\"]+")


def safe_error(exc: BaseException) -> str:
    """Hata metnini kaydetmeye uygun hâle getirir: adreslerdeki yol/sorgu (token içerebilir) atılır, kısaltılır."""
    text = _URL.sub(lambda m: (m.group(0).split("/")[2] if m.group(0).count("/") >= 2 else "adres"), str(exc))
    return f"{type(exc).__name__}: {text}"[:300]


@dataclass
class RunResult:
    source: str
    status: str  # ok | partial | error | skipped
    stats: FetchStats
    message: str = ""


def _parse_time(value: Any) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


# --------------------------------------------------------------------------- bir kaynağın turu
def run_source(
    source: Source,
    db: PriceStore,
    stores: dict[str, dict[str, Any]],
    products: list[ProductRef],
    *,
    now: datetime | None = None,
    force: bool = False,
    dry_run: bool = False,
    limiter: RateLimiter | None = None,
) -> RunResult:
    now = now or datetime.now(UTC)
    stats = FetchStats()
    store = stores.get(source.store_domain.lower())
    if store is None or not store.get("is_active", True):
        return RunResult(source.name, "skipped", stats, f"mağaza yok ya da pasif: {source.store_domain}")
    if source.is_demo != (store["source_type"] == "demo"):
        # Demo fiyat canlı mağazaya, canlı fiyat demo mağazaya asla yazılmaz.
        return RunResult(source.name, "skipped", stats, "kaynak türü mağaza türüyle uyuşmuyor (demo/canlı)")
    last = _parse_time(store.get("last_run_at"))
    if last and not force and now - last < source.min_interval:
        return RunResult(source.name, "skipped", stats, f"son tur çok yakın ({last:%d.%m %H:%M}); aralık beklenir")

    run_id = None if dry_run else db.start_run(store["id"], source.name)
    limiter = limiter or RateLimiter(source.min_seconds_between_requests)
    rows: dict[str, dict[str, Any]] = {}
    status, error = "ok", None
    consecutive = 0
    try:
        for product in products[: source.max_products_per_run]:
            limiter.wait()
            try:
                offers = source.fetch_offers(product)
                consecutive = 0
            except RateLimited:
                raise
            except SourceError as exc:
                stats.failed_products += 1
                consecutive += 1
                log.warning("  %s: %s", product.model_name, safe_error(exc))
                if consecutive >= MAX_CONSECUTIVE_FAILURES:
                    raise
                continue
            for offer in offers:
                problem = offer_problem(offer, source.store_domain, now)
                if problem:
                    stats.reject(problem)
                    continue
                if offer.product_id is not None:
                    # product_id yalnızca demo kaynaktan kabul edilir (canlı veride eşleştirme zorunlu)
                    target = product if source.is_demo and offer.product_id == product.id else None
                else:
                    target = find_product(offer, products)
                if target is None or target.id != product.id:
                    stats.unmatched += 1
                    continue
                if target.id in rows:
                    continue  # aynı turda aynı ürün için tek fiyat
                rows[target.id] = {
                    "product_id": target.id,
                    "store_id": store["id"],
                    "price": str(offer.price),
                    "currency": offer.currency,
                    "url": offer.url,
                    "checked_at": offer.checked_at.isoformat(),
                    "source": offer.source,
                    "is_demo": source.is_demo,
                    "in_stock": offer.in_stock,
                }
        if stats.failed_products:
            status = "partial"
    except RateLimited as exc:
        status, error = ("partial" if rows else "error"), safe_error(exc)
    except Exception as exc:  # beklenmeyen her hata: eski fiyatlar yerinde kalır, kontrolden geçenler yazılır
        status, error = ("partial" if rows else "error"), safe_error(exc)

    stats.requests = source.requests
    if status != "error" and rows and not dry_run:
        try:
            db.insert_offers(list(rows.values()))
        except Exception as exc:
            status, error = "error", safe_error(exc)
    if status != "error":
        stats.offers_written = len(rows)

    if not dry_run:
        if run_id is not None:
            db.finish_run(run_id, status, stats, error)
        db.set_store_status(store["id"], status, now)
    msg = (
        f"{len(rows)} fiyat {'yazılacak' if dry_run else 'yazıldı'}, {stats.unmatched} eşleşmedi, "
        f"{stats.rejected} reddedildi, {stats.failed_products} ürün hata"
    )
    if error:
        msg += f" · {error}"
    return RunResult(source.name, status, stats, msg)


# --------------------------------------------------------------------------- kaynakları kurma
def load_feed_sources(path: Path) -> list[Source]:
    """api/sources.json → canlı kaynaklar. Dosya yoksa boş liste (henüz izinli kaynak yok)."""
    if not path.exists():
        return []
    raw = json.loads(path.read_text(encoding="utf-8"))
    out: list[Source] = []
    for item in raw.get("sources", []):
        if item.get("enabled") is False:
            continue
        if item.get("type") != "feed":
            raise SourceConfigError(f"bilinmeyen kaynak türü: {item.get('type')}")
        out.append(FeedSource(FeedConfig.from_dict(item)))
    return out


def demo_sources(db: PriceStore, stores: dict[str, dict[str, Any]]) -> list[Source]:
    return [
        DemoSource(domain, db.base_offers(s["id"]))
        for domain, s in sorted(stores.items())
        if s["source_type"] == "demo" and s.get("is_active", True)
    ]


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description="İzinli kaynaklardan fiyatları günceller.")
    parser.add_argument("--source", action="append", help="yalnızca bu kaynak(lar); 'demo' = demo mağazalar")
    parser.add_argument("--force", action="store_true", help="en kısa aralığı bekleme (dikkat: istek sınırı)")
    parser.add_argument("--dry-run", action="store_true", help="veritabanına yazma")
    parser.add_argument("--no-score", action="store_true", help="sonra F/P puanlarını yeniden hesaplama")
    parser.add_argument("--no-alerts", action="store_true", help="sonra fiyat alarmlarını kontrol etme")
    args = parser.parse_args(argv)

    settings = get_settings()
    db = SupabasePriceStore(settings)
    stores = db.stores()
    wanted = set(args.source or [])
    sources: list[Source] = []
    if "demo" in wanted:
        sources += demo_sources(db, stores)
    try:
        feeds = load_feed_sources(Path(settings.sources_file))
    except SourceConfigError as exc:
        log.error("Kaynak yapılandırması hatalı, hiçbir şey çalıştırılmadı: %s", exc)
        return 2
    sources += [s for s in feeds if not wanted or s.name in wanted or s.name.removeprefix("feed:") in wanted]
    if not sources:
        log.info(
            "Çalıştırılacak kaynak yok. İzinli canlı kaynak henüz yapılandırılmadı (api/sources.json); "
            "altyapıyı denemek için: --source demo"
        )
        return 0

    products = db.products()
    log.info("%d ürün, %d kaynak", len(products), len(sources))
    wrote = False
    worst = 0
    for source in sources:
        result = run_source(source, db, stores, products, force=args.force, dry_run=args.dry_run)
        log.info("[%s] %s · %s", result.status, result.source, result.message)
        wrote = wrote or result.stats.offers_written > 0
        worst = max(worst, {"ok": 0, "skipped": 0, "partial": 1, "error": 1}[result.status])

    if wrote and not args.dry_run and not args.no_score:
        from scripts import score_products

        log.info("Fiyatlar değişti → F/P puanları yeniden hesaplanıyor")
        score_products.main([])
    if wrote and not args.dry_run and not args.no_alerts:
        # Faz 9: yeni fiyatlar hedefin altına düştüyse alarm sahiplerine bildirim gönder
        from scripts import check_alerts

        log.info("Fiyatlar değişti → fiyat alarmları kontrol ediliyor")
        check_alerts.main([])
    return worst


if __name__ == "__main__":
    sys.exit(main())
