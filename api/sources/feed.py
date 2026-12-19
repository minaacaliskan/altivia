"""İzinli ürün akışı (feed) adaptörü: CSV veya JSON.

Ne için: bir satış ortaklığı ağı ya da mağaza, ürünlerini ve fiyatlarını **yazılı izinle** bir dosya/adres olarak
verdiğinde (ürün akışı). Akış her turda BİR KEZ indirilir (tek istek), sonra ürünler bellekte aranır.

Güvenlik:
- Kullanım şartlarının linki ve kontrol tarihi yapılandırmada yoksa adaptör kurulmaz (SourceConfigError).
- Akış adresi yalnızca https ve yalnızca yapılandırmada yazan alan adından indirilir.
- Adres bir anahtar/token içerebilir → yapılandırmaya değil, ortam değişkenine yazılır (`location_env`).
- En çok 20 MB okunur; bozuk satır atlanır, uydurma değer üretilmez.
"""

import csv
import io
import json
import os
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import httpx

from sources.base import (
    ProductRef,
    RateLimited,
    Source,
    SourceConfigError,
    SourceError,
    SourceOffer,
    parse_price,
)
from sources.matching import normalize_code, normalize_gtin, normalize_text

MAX_FEED_BYTES = 20 * 1024 * 1024
TIMEOUT_SECONDS = 30.0

#: Akıştaki sütun adlarının varsayılanları (yapılandırmada `columns` ile değiştirilebilir)
DEFAULT_COLUMNS = {
    "gtin": "gtin",
    "model_code": "model_code",
    "brand": "brand",
    "title": "title",
    "variant": "variant",
    "price": "price",
    "currency": "currency",
    "url": "url",
    "in_stock": "in_stock",
    "updated_at": "updated_at",
}


@dataclass
class FeedConfig:
    name: str
    store_domain: str
    format: str  # "csv" | "json"
    terms_url: str
    terms_checked_on: date
    location: str  # yerel dosya yolu ya da https adresi
    feed_host: str | None = None  # https adresi için izin verilen alan adı
    columns: dict[str, str] = field(default_factory=lambda: dict(DEFAULT_COLUMNS))
    min_interval_hours: float = 6.0
    default_currency: str = "TRY"

    @classmethod
    def from_dict(cls, raw: dict[str, Any], env: dict[str, str] | None = None) -> "FeedConfig":
        env = os.environ if env is None else env
        name = str(raw.get("name") or "").strip()
        if not name:
            raise SourceConfigError("kaynak adı (name) yok")
        # Uyum: kullanım şartları okunmadan kaynak açılmaz.
        terms_url = str(raw.get("terms_url") or "").strip()
        terms_checked = str(raw.get("terms_checked_on") or "").strip()
        if not terms_url.startswith("https://") or not terms_checked:
            raise SourceConfigError(
                f"{name}: kullanım şartları belgelenmemiş (terms_url ve terms_checked_on zorunlu)"
            )
        try:
            checked_on = date.fromisoformat(terms_checked)
        except ValueError as exc:
            raise SourceConfigError(f"{name}: terms_checked_on YYYY-AA-GG olmalı") from exc
        if (raw.get("permission") or "") not in ("api", "affiliate", "feed"):
            raise SourceConfigError(f"{name}: permission 'api', 'affiliate' veya 'feed' olmalı")

        location = str(raw.get("location") or "")
        if raw.get("location_env"):
            location = env.get(str(raw["location_env"]), "")
        if not location:
            raise SourceConfigError(f"{name}: akış konumu yok (location veya location_env)")
        fmt = str(raw.get("format") or "").lower()
        if fmt not in ("csv", "json"):
            raise SourceConfigError(f"{name}: format 'csv' veya 'json' olmalı")
        feed_host = raw.get("feed_host")
        if location.startswith("http"):
            host = (urlsplit(location).hostname or "").lower()
            if not location.startswith("https://"):
                raise SourceConfigError(f"{name}: akış adresi https olmalı")
            if not feed_host or host != str(feed_host).lower():
                raise SourceConfigError(f"{name}: akış alan adı feed_host ile aynı olmalı")
        columns = dict(DEFAULT_COLUMNS)
        columns.update({k: str(v) for k, v in (raw.get("columns") or {}).items() if k in DEFAULT_COLUMNS})
        interval = float(raw.get("min_interval_hours") or 6)
        return cls(
            name=name,
            store_domain=str(raw.get("store_domain") or "").lower(),
            format=fmt,
            terms_url=terms_url,
            terms_checked_on=checked_on,
            location=location,
            feed_host=str(feed_host).lower() if feed_host else None,
            columns=columns,
            min_interval_hours=max(1.0, interval),  # saatte birden sık hiç çalışmaz
            default_currency=str(raw.get("default_currency") or "TRY").upper(),
        )


def _truthy(value: Any) -> bool | None:
    if value is None or value == "":
        return None
    if isinstance(value, bool):
        return value
    text = normalize_text(str(value))
    if text in ("1", "true", "yes", "evet", "var", "in stock", "instock", "stokta"):
        return True
    if text in ("0", "false", "no", "hayir", "yok", "out of stock", "outofstock", "tukendi"):
        return False
    return None


def _parse_time(value: Any, fallback: datetime) -> datetime:
    if not value:
        return fallback
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return fallback
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=UTC)


class FeedSource(Source):
    def __init__(
        self,
        config: FeedConfig,
        fetch_bytes: Callable[[str], bytes] | None = None,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ):
        super().__init__()
        self.config = config
        self.name = f"feed:{config.name}"
        self.store_domain = config.store_domain
        self.min_interval = timedelta(hours=config.min_interval_hours)
        self.min_seconds_between_requests = 0.0  # akış bir kez indirilir; ürün başına istek yok
        self._fetch_bytes = fetch_bytes or self._download
        self._now = now
        self._by_gtin: dict[str, list[SourceOffer]] | None = None
        self._by_code: dict[str, list[SourceOffer]] = {}
        self.bad_rows = 0

    # ------------------------------------------------------------------ indirme
    def _download(self, location: str) -> bytes:
        if not location.startswith("https://"):
            path = Path(location)
            if path.stat().st_size > MAX_FEED_BYTES:
                raise SourceError("akış dosyası 20 MB'tan büyük")
            return path.read_bytes()
        try:
            with httpx.Client(timeout=TIMEOUT_SECONDS, follow_redirects=False) as client:
                with client.stream("GET", location) as res:
                    if res.status_code == 429:
                        raise RateLimited("kaynak istek sınırı (429)")
                    if res.status_code != 200:
                        raise SourceError(f"akış indirilemedi (HTTP {res.status_code})")
                    buf = bytearray()
                    for chunk in res.iter_bytes():
                        buf += chunk
                        if len(buf) > MAX_FEED_BYTES:
                            raise SourceError("akış 20 MB'tan büyük")
                    return bytes(buf)
        except httpx.HTTPError as exc:
            raise SourceError(f"akış indirilemedi ({type(exc).__name__})") from exc

    def _rows(self, data: bytes) -> list[dict[str, Any]]:
        text = data.decode("utf-8-sig", errors="replace")
        if self.config.format == "csv":
            sample = text[:4096]
            delimiter = ";" if sample.count(";") > sample.count(",") else ","
            return list(csv.DictReader(io.StringIO(text), delimiter=delimiter))
        try:
            parsed = json.loads(text)
        except json.JSONDecodeError as exc:
            raise SourceError("akış JSON değil") from exc
        if isinstance(parsed, dict):
            parsed = parsed.get("products") or parsed.get("items") or []
        if not isinstance(parsed, list):
            raise SourceError("akışta ürün listesi yok")
        return [r for r in parsed if isinstance(r, dict)]

    def _to_offer(self, row: dict[str, Any], fetched_at: datetime) -> SourceOffer | None:
        col = self.config.columns
        price = parse_price(row.get(col["price"]))
        url = str(row.get(col["url"]) or "").strip()
        if price is None or not url:
            return None
        currency = str(row.get(col["currency"]) or self.config.default_currency).strip().upper()
        if currency == "TL":
            currency = "TRY"

        def opt(key: str) -> str | None:
            value = row.get(col[key])
            return str(value).strip()[:200] if value not in (None, "") else None

        return SourceOffer(
            price=price,
            currency=currency,
            url=url,
            # Akış kendi güncelleme zamanını verirse o; vermezse indirme anı. İndirmeden yeni olamaz.
            checked_at=min(_parse_time(row.get(col["updated_at"]), fetched_at), fetched_at),
            source=self.name,
            gtin=opt("gtin"),
            model_code=opt("model_code"),
            brand=opt("brand"),
            model_name=opt("title"),
            variant=opt("variant"),
            in_stock=_truthy(row.get(col["in_stock"])),
        )

    def _load(self) -> None:
        self.requests += 1
        fetched_at = self._now()
        rows = self._rows(self._fetch_bytes(self.config.location))
        by_gtin: dict[str, list[SourceOffer]] = {}
        for row in rows:
            offer = self._to_offer(row, fetched_at)
            if offer is None:
                self.bad_rows += 1
                continue
            gtin = normalize_gtin(offer.gtin)
            if gtin:
                by_gtin.setdefault(gtin, []).append(offer)
            code = normalize_code(offer.model_code)
            if code:
                self._by_code.setdefault(code, []).append(offer)
        self._by_gtin = by_gtin

    # ----------------------------------------------------------------- arayüz
    def fetch_offers(self, product: ProductRef) -> list[SourceOffer]:
        if self._by_gtin is None:
            self._load()
        assert self._by_gtin is not None
        found: list[SourceOffer] = []
        gtin = normalize_gtin(product.gtin)
        if gtin:
            found += self._by_gtin.get(gtin, [])
        code = normalize_code(product.model_code)
        if code:
            found += [o for o in self._by_code.get(code, []) if o not in found]
        return found  # son karar matching.match_offer'da
