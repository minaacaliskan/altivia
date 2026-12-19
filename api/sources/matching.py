"""Model eşleştirme: kaynaktaki kayıt, katalogdaki hangi ürün (varyant)?

Kural (faz dosyası): aynı ürün/model **ve** varyant olmalı; emin olunamazsa eşleştirme YAPILMAZ.
Yanlış eşleşme, kullanıcıya başka bir ürünün fiyatını göstermek demektir → eşleşmemek daha iyidir.

Sıra:
1. İki tarafta da geçerli GTIN/EAN varsa yalnızca ona bakılır (eşitse eşleşir, değilse eşleşmez).
2. GTIN yoksa: model kodu + marka + varyant üçü birden aynı olmalı.
3. Ürün adı benzerliği tek başına ASLA yeterli değil.
"""

import re
import unicodedata
from dataclasses import dataclass

from sources.base import ProductRef, SourceOffer


def normalize_gtin(value: str | None) -> str | None:
    """GTIN-8/12/13/14'ü 14 haneye tamamlar. Kontrol hanesi yanlışsa None (bozuk kod = kod yok)."""
    if not value:
        return None
    digits = re.sub(r"[\s-]", "", str(value))
    if not digits.isdigit() or len(digits) not in (8, 12, 13, 14):
        return None
    body, check = digits[:-1], int(digits[-1])
    # GS1 kontrol hanesi: sağdan başlayarak 3,1,3,1... ağırlıkları
    total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(body)))
    if (10 - total % 10) % 10 != check:
        return None
    return digits.zfill(14)


def normalize_code(value: str | None) -> str | None:
    """Model kodu: büyük harf, yalnızca harf/rakam ("SM-A556B/DS" → "SMA556BDS")."""
    if not value:
        return None
    code = re.sub(r"[^0-9A-Za-z]", "", str(value)).upper()
    return code or None


def normalize_text(value: str | None) -> str:
    """Marka/varyant karşılaştırması: Türkçe büyük/küçük harf, aksan ve boşluk farkları yok sayılır."""
    if not value:
        return ""
    # Akışlar marka adlarını farklı yazar ("MIRA", "Mira", "İPHONE"): I/İ/ı/i hepsi aynı harf sayılır.
    text = str(value).replace("İ", "i").replace("ı", "i").casefold()
    text = unicodedata.normalize("NFKD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", text).strip()


@dataclass(frozen=True)
class Match:
    matched: bool
    by: str | None  # "gtin" | "model_code" | None
    reason: str


def match_offer(offer: SourceOffer, product: ProductRef) -> Match:
    offer_gtin, product_gtin = normalize_gtin(offer.gtin), normalize_gtin(product.gtin)
    if offer_gtin and product_gtin:
        if offer_gtin == product_gtin:
            return Match(True, "gtin", "GTIN aynı")
        return Match(False, None, "GTIN farklı")

    offer_code, product_code = normalize_code(offer.model_code), normalize_code(product.model_code)
    if not (offer_code and product_code):
        return Match(False, None, "GTIN veya model kodu yok; ada göre eşleştirilmez")
    if offer_code != product_code:
        return Match(False, None, "model kodu farklı")
    if normalize_text(offer.brand) != normalize_text(product.brand):
        return Match(False, None, "marka farklı ya da yok")
    # Varyant (renk/hafıza): iki tarafta da aynı olmalı. Birinde var diğerinde yoksa emin değiliz.
    if normalize_text(offer.variant) != normalize_text(product.variant):
        return Match(False, None, "varyant farklı ya da belirsiz")
    return Match(True, "model_code", "model kodu + marka + varyant aynı")


def find_product(offer: SourceOffer, products: list[ProductRef]) -> ProductRef | None:
    """Kaydın eşleştiği TEK ürünü döndürür. Birden çok ürüne uyuyorsa belirsizdir → None."""
    hits = [p for p in products if match_offer(offer, p).matched]
    return hits[0] if len(hits) == 1 else None
