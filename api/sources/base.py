"""Tüm veri kaynaklarının ortak arayüzü ve ortak kontroller.

Neden ortak arayüz: Amazon, bir satış ortaklığı akışı ya da demo kaynak — hepsi aynı biçimde kayıt döndürür.
Böylece güncelleme işi (scripts/update_prices.py) kaynağın ne olduğunu bilmeden aynı kontrolleri uygular:
fiyat > 0, para birimi geçerli, link mağazanın kendi alan adında, zaman damgası gelecekte değil.
"""

import re
import time
from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit


class SourceError(Exception):
    """Kaynaktan veri alınamadı (ağ hatası, bozuk yanıt...). Tek ürün için; tur devam edebilir."""


class RateLimited(SourceError):
    """Kaynak istek sınırına ulaşıldı (ör. HTTP 429). Tur hemen durdurulur: sınırı zorlamayız."""


class SourceConfigError(Exception):
    """Kaynak yapılandırması eksik/yanlış (ör. kullanım şartları belgelenmemiş). Kaynak hiç çalıştırılmaz."""


@dataclass(frozen=True)
class ProductRef:
    """Katalogdaki bir ürün (varyant). Eşleştirme için gereken alanlar."""

    id: str
    brand: str
    model_name: str
    model_code: str | None = None
    variant: str | None = None
    gtin: str | None = None


@dataclass(frozen=True)
class SourceOffer:
    """Kaynaktan gelen tek fiyat kaydı (faz dosyasındaki zorunlu alanlar: ürün/model, satıcı, fiyat,
    para birimi, link, checked_at, source)."""

    price: Decimal
    currency: str
    url: str
    checked_at: datetime
    source: str
    # Eşleştirme bilgileri (biri yeterli değil, kurallar matching.py'de)
    gtin: str | None = None
    model_code: str | None = None
    brand: str | None = None
    model_name: str | None = None
    variant: str | None = None
    in_stock: bool | None = None
    # Yalnızca demo kaynak doldurur: demo ürünlerin GTIN'i yok, kayıt zaten o ürünün eski fiyatından türetilir.
    product_id: str | None = None


class Source(ABC):
    """Bir veri kaynağı adaptörü."""

    #: Kısa ad, `offers.source` sütununa yazılır (ör. "feed:ornek-ag")
    name: str
    #: Fiyatların ait olduğu mağazanın alan adı (stores.domain ile aynı olmalı)
    store_domain: str
    #: Demo kaynak mı? Demo kaynak yalnızca demo mağazaya, canlı kaynak yalnızca canlı mağazaya yazabilir.
    is_demo: bool = False
    #: İki güncelleme turu arasında en az bu kadar süre (kaynağın istek sınırına uymak için)
    min_interval: timedelta = timedelta(hours=6)
    #: Bir turda en çok bu kadar ürün sorulur
    max_products_per_run: int = 500
    #: İki istek arasında en az bu kadar saniye
    min_seconds_between_requests: float = 1.0

    def __init__(self) -> None:
        self.requests = 0  # bu turda kaynağa yapılan istek sayısı (source_runs.requests)

    @abstractmethod
    def fetch_offers(self, product: ProductRef) -> list[SourceOffer]:
        """Bu ürün için kaynaktaki teklifleri döndürür. Bulunamazsa boş liste."""


class RateLimiter:
    """İki istek arasında en az `min_seconds` bekletir. Saat ve uyku fonksiyonu testte değiştirilebilir."""

    def __init__(
        self,
        min_seconds: float,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
    ):
        self.min_seconds = max(0.0, min_seconds)
        self._clock = clock
        self._sleep = sleep
        self._last: float | None = None

    def wait(self) -> None:
        now = self._clock()
        if self._last is not None:
            remaining = self.min_seconds - (now - self._last)
            if remaining > 0:
                self._sleep(remaining)
                now = self._clock()
        self._last = now


_CURRENCY = re.compile(r"^[A-Z]{3}$")
_GROUPED = re.compile(r"^\d{1,3}(\.\d{3})+$")  # 24.999 / 1.249.000
MAX_PRICE = Decimal("10000000")  # numeric(12,2) sınırının altında; bundan büyüğü bozuk veri sayılır


def parse_price(value: object) -> Decimal | None:
    """"24.999,90", "24999.90", 24999 → Decimal. Anlaşılmazsa None (uydurma yok)."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float, Decimal)):
        text = str(value)
    else:
        text = str(value).strip().replace("TL", "").replace("₺", "").replace(" ", "")
        if "," in text and "." in text:
            # Türkçe biçim: 24.999,90 (nokta binlik, virgül ondalık)
            if text.rfind(",") > text.rfind("."):
                text = text.replace(".", "").replace(",", ".")
            else:
                text = text.replace(",", "")
        elif "," in text:
            if _GROUPED.match(text.replace(",", ".")):
                return None  # "24,999": binlik mi ondalık mı belli değil → tahmin etmeyiz
            text = text.replace(",", ".")
        elif _GROUPED.match(text):
            text = text.replace(".", "")  # "24.999" → 24999 (Türkçe binlik ayırıcı)
    try:
        price = Decimal(text)
    except InvalidOperation:
        return None
    if not price.is_finite():
        return None
    return price.quantize(Decimal("0.01"))


def offer_problem(offer: SourceOffer, store_domain: str, now: datetime | None = None) -> str | None:
    """Kaydı veritabanına yazmadan önceki kontrol. Sorun varsa Türkçe neden, yoksa None."""
    now = now or datetime.now(UTC)
    if not (Decimal("0") < offer.price < MAX_PRICE):
        return "fiyat geçersiz"
    if not _CURRENCY.match(offer.currency or ""):
        return "para birimi geçersiz"
    parts = urlsplit(offer.url or "")
    if parts.scheme != "https" or (parts.hostname or "").lower() != store_domain.lower():
        # Veritabanındaki offers_check_url tetikleyicisiyle aynı kural (FR-15): link yalnızca mağazanın kendi alan adı
        return "link mağazanın alan adında değil"
    if parts.port is not None or parts.username or parts.password:
        return "link geçersiz"
    if offer.checked_at.tzinfo is None:
        return "zaman damgasında saat dilimi yok"
    if offer.checked_at > now + timedelta(minutes=5):
        return "zaman damgası gelecekte"
    if not offer.source:
        return "kaynak adı yok"
    return None


@dataclass
class FetchStats:
    """Bir turun sayaçları (source_runs satırına yazılır)."""

    requests: int = 0
    offers_written: int = 0
    unmatched: int = 0
    rejected: int = 0
    failed_products: int = 0
    reasons: dict[str, int] = field(default_factory=dict)

    def reject(self, reason: str) -> None:
        self.rejected += 1
        self.reasons[reason] = self.reasons.get(reason, 0) + 1
