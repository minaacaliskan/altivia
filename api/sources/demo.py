"""Demo kaynak: demo mağazaların fiyatlarını uydurma ama tutarlı biçimde yeniler.

Neden var: izinli canlı kaynak henüz yok (docs/analiz/08-veri-kaynaklari.md). Güncelleme altyapısını
(eşleştirme dışındaki her adım, veritabanına yazma, durum kaydı, eski fiyat işareti) uçtan uca denemek için.

Kurallar:
- Her kayıt `is_demo = true` yazılır → arayüzde "Demo veri" rozeti; güncel fiyat gibi sunulmaz.
- Yalnızca `source_type = 'demo'` olan mağazaya yazabilir (güncelleme işi bunu ayrıca kontrol eder).
- Yeni fiyat, o mağazadaki son demo fiyatından en çok ±%1,5 sapar; aynı 6 saatlik dilimde aynı sonucu verir.
- Yalnızca elle istenince çalışır: `python -m scripts.update_prices --source demo`.
"""

import hashlib
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from sources.base import ProductRef, Source, SourceOffer

MAX_CHANGE = Decimal("0.015")


@dataclass(frozen=True)
class BaseOffer:
    price: Decimal
    currency: str
    url: str


def demo_price(base: Decimal, product_id: str, store_domain: str, slot: str) -> Decimal:
    """Belirlenimci (deterministik) küçük oynama: -%1,5 … +%1,5, sonra "…9" ile biten TL fiyat."""
    digest = hashlib.sha256(f"{product_id}|{store_domain}|{slot}".encode()).digest()
    ratio = Decimal(int.from_bytes(digest[:4], "big")) / Decimal(2**32 - 1)  # 0…1
    change = (ratio * 2 - 1) * MAX_CHANGE
    raw = base * (1 + change)
    rounded = (raw / 10).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * 10 - 1
    return max(Decimal("1"), rounded).quantize(Decimal("0.01"))


class DemoSource(Source):
    is_demo = True
    min_seconds_between_requests = 0.0

    def __init__(
        self,
        store_domain: str,
        base_offers: dict[str, BaseOffer],
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ):
        super().__init__()
        self.name = "demo-guncelleme"
        self.store_domain = store_domain
        self.min_interval = timedelta(hours=6)
        self._base = base_offers  # product_id → o mağazadaki son demo fiyatı
        self._now = now

    def fetch_offers(self, product: ProductRef) -> list[SourceOffer]:
        base = self._base.get(product.id)
        if base is None:
            return []  # bu mağaza bu ürünü hiç satmadıysa yeni ürün uydurmayız
        self.requests += 1
        now = self._now()
        slot = f"{now:%Y-%m-%d}-{now.hour // 6}"
        return [
            SourceOffer(
                price=demo_price(base.price, product.id, self.store_domain, slot),
                currency=base.currency,
                url=base.url,
                checked_at=now,
                source=self.name,
                product_id=product.id,
            )
        ]
