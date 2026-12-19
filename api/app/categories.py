"""Kategori kaydı: uygulamanın desteklediği kategorilerin TEK listesi (Faz 8 – çok kategorili altyapı).

Yeni bir kategori eklemek için:
  1. Buraya bir `Category` satırı ekle (id, ad, netleştirme sorusu, bütçe seçenekleri).
  2. app/analyze/rules.py → CATEGORY_PATTERNS (asistanın tanıyacağı kelimeler).
  3. app/analyze/weights.py → CATEGORY_FEATURES (önemli özellikler) ve gerekirse amaç çarpanları.
  4. app/recommend/features.py → SPEC_KEYS ve puan kuralı (özellik metni → 0–100).
  5. Veritabanı: categories satırı + ürünler (supabase/migrations).
  6. Mobil: mobile/mocks/products.ts → CategoryId ve categories; mobile/lib/analyze.ts → ad ve emoji.
tests/test_categories.py bu listelerin birbiriyle tutarlı olduğunu kontrol eder.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Category:
    id: str
    label: str
    group: str  # "elektronik" | "güzellik" | "moda"
    purpose_question: str
    purpose_options: tuple[str, ...]
    budget_options: tuple[int, ...]  # TL; netleştirme sorusundaki düğmeler


CATEGORIES: tuple[Category, ...] = (
    # ---------------------------------------------------------------- elektronik
    Category("laptop", "Laptop", "elektronik", "Laptopu en çok ne için kullanacaksın?",
             ("Ders", "İş", "Oyun", "Tasarım"), (15_000, 25_000, 40_000, 60_000)),
    Category("telefon", "Telefon", "elektronik", "Telefonu en çok ne için kullanacaksın?",
             ("Günlük", "Fotoğraf", "Oyun", "İş"), (10_000, 20_000, 35_000, 60_000)),
    Category("kulaklik", "Kulaklık", "elektronik", "Kulaklığı en çok nerede kullanacaksın?",
             ("Spor", "Oyun", "Günlük", "Toplantı"), (1_000, 3_000, 6_000, 12_000)),
    Category("televizyon", "Televizyon", "elektronik", "Televizyonda en çok ne yapacaksın?",
             ("Film", "Oyun", "Spor", "Günlük"), (15_000, 25_000, 40_000, 70_000)),
    Category("ev-aleti", "Küçük ev aleti", "elektronik", "Bu ürünü ne için kullanacaksın?",
             ("Günlük", "Temizlik", "Mutfak"), (1_000, 3_000, 6_000, 12_000)),
    # ---------------------------------------------------------------- güzellik
    Category("makyaj", "Makyaj", "güzellik", "Makyajı en çok ne için kullanacaksın?",
             ("Günlük", "Özel gün", "İş", "Spor"), (250, 500, 1_000, 2_000)),
    Category("cilt-bakimi", "Cilt bakımı", "güzellik", "Cilt tipin nasıl?",
             ("Yağlı cilt", "Kuru cilt", "Karma cilt", "Hassas cilt"), (300, 600, 1_200, 2_500)),
    # ---------------------------------------------------------------- moda
    Category("giyim", "Giyim", "moda", "Kıyafeti en çok nerede giyeceksin?",
             ("Günlük", "İş", "Spor", "Özel gün"), (500, 1_000, 2_000, 4_000)),
    Category("ayakkabi", "Ayakkabı", "moda", "Ayakkabıyı en çok ne için kullanacaksın?",
             ("Günlük", "Koşu", "İş", "Yürüyüş"), (1_000, 2_500, 4_000, 7_000)),
)  # fmt: skip

CATEGORY_IDS: tuple[str, ...] = tuple(c.id for c in CATEGORIES)
CATEGORY_BY_ID: dict[str, Category] = {c.id: c for c in CATEGORIES}
CATEGORY_LABELS: dict[str, str] = {c.id: c.label for c in CATEGORIES}
#: "Hangi tür ürün arıyorsun?" sorusundaki düğmeler (her gruptan örnekler; tamamı yazılarak da anlaşılır)
CATEGORY_OPTIONS: list[str] = ["Telefon", "Laptop", "Makyaj", "Cilt bakımı", "Giyim", "Ayakkabı"]
