"""30 örnek Türkçe cümle: kurallı analiz (LLM'siz) doğruluğu ≥ %90 olmalı (Faz 6 hedefi).

Bir cümle, kategori + bütçe (en az/en çok) + amaçlar + istenmeyenler HEPSİ doğruysa "doğru" sayılır.
Format: (cümle, kategori, en_az, en_çok, amaçlar, istenmeyenler)
"""

import pytest

from app.analyze.rules import analyze_rules

CASES = [
    ("Üniversitede ders ve yazılım için 25.000 TL'ye laptop, oyun oynamıyorum", "laptop", None, 25000, {"ders", "yazılım"}, {"oyun"}),
    ("Öğrenciyim, ders için 20 bine kadar bir dizüstü bilgisayar arıyorum", "laptop", None, 20000, {"ders"}, set()),
    ("Oyun oynamak için 40 bin TL altı laptop önerir misin", "laptop", None, 40000, {"oyun"}, set()),
    ("Grafik tasarım ve video kurgu için 60.000 TL'ye kadar bilgisayar", "laptop", None, 60000, {"tasarım", "video"}, set()),
    ("İş için hafif bir laptop lazım, bütçem 30 bin", "laptop", None, 30000, {"iş"}, set()),
    ("Koşu için 3.000 TL altı kablosuz kulaklık", "kulaklik", None, 3000, {"koşu"}, set()),
    ("Toplantılar için 5 bin liraya kadar gürültü engellemeli kulaklık", "kulaklik", None, 5000, {"toplantı"}, set()),
    ("Müzik dinlemek için 2000 TL'ye kulaklık, spor yapmıyorum", "kulaklik", None, 2000, {"müzik"}, {"spor"}),
    ("1.500 TL civarı basit bir kulaklık", "kulaklik", None, 1500, {"basit"}, set()),
    ("Annem için basit bir telefon, 8 bin TL'yi geçmesin", "telefon", None, 8000, {"basit"}, set()),
    ("Fotoğraf çekmek için 25k bütçeli telefon", "telefon", None, 25000, {"fotoğraf"}, set()),
    ("20-30 bin arası telefon bakıyorum", "telefon", 20000, 30000, set(), set()),
    ("Günlük kullanım için 15 bin TL'ye kadar akıllı telefon, oyun önemli değil", "telefon", None, 15000, {"günlük"}, {"oyun"}),
    ("En az 10 bin TL'lik, 5G destekli bir telefon istiyorum", "telefon", 10000, None, set(), set()),
    ("Telefon oyun oynamak için, 35.000 TL'ye kadar", "telefon", None, 35000, {"oyun"}, set()),
    ("Film izlemek için 25 bin TL'ye televizyon", "televizyon", None, 25000, {"film"}, set()),
    ("Oyun konsolu bağlayacağım, 40 bin altı 4K tv", "televizyon", None, 40000, {"oyun"}, set()),
    ("Salon için 15.000 TL'ye kadar bir televizyon bakıyorum", "televizyon", None, 15000, set(), set()),
    ("Robot süpürge arıyorum, 10 bin TL'yi aşmasın", "ev-aleti", None, 10000, set(), set()),
    ("3 bin TL'ye kadar air fryer", "ev-aleti", None, 3000, set(), set()),
    ("Kahve makinesi, 6000 TL bütçem var", "ev-aleti", None, 6000, set(), set()),
    ("Yazılım geliştirme için 50 bin TL'ye kadar dizüstü, ekran kartı şart değil", "laptop", None, 50000, {"yazılım"}, set()),
    ("Seyahat için hafif bir laptop, 35 bin TL altı", "laptop", None, 35000, {"seyahat"}, set()),
    ("Koşarken kullanmak için 4000 TL kulaklık, gürültü engelleme istemiyorum", "kulaklik", None, 4000, {"koşu"}, {"gürültü engelleme"}),
    ("Babam için ucuz bir telefon bakıyorum", "telefon", None, None, {"basit"}, set()),
    ("Bir laptop arıyorum", "laptop", None, None, set(), set()),
    ("iyi bir kulaklık", "kulaklik", None, None, set(), set()),
    ("Merhaba, bana bir şey önerir misin?", None, None, None, set(), set()),
    ("16 GB RAM, 15,6 inç ekranlı laptop, 28 bin TL'ye kadar, yazılım için", "laptop", None, 28000, {"yazılım"}, set()),
    ("Ders çalışmak için 12 bin lira bütçeyle telefon, oyun oynamam", "telefon", None, 12000, {"ders"}, {"oyun"}),
]  # fmt: skip


def _matches(case) -> bool:
    text, category, b_min, b_max, purposes, exclude = case
    out = analyze_rules(text)
    return (
        out.category == category
        and out.budget_min == b_min
        and out.budget_max == b_max
        and set(out.purposes) == purposes
        and set(out.exclude) == exclude
    )


def test_set_has_30_cases():
    assert len(CASES) == 30


def test_rules_accuracy_at_least_90_percent():
    failures = [c[0] for c in CASES if not _matches(c)]
    accuracy = 1 - len(failures) / len(CASES)
    assert accuracy >= 0.90, f"doğruluk %{accuracy * 100:.0f}; yanlış çıkanlar: {failures}"


@pytest.mark.parametrize("case", CASES, ids=lambda c: c[0][:40])
def test_each_case_report(case):
    """Tek tek raporlanır; yalnızca toplam doğruluk testi kapıyı belirler."""
    if not _matches(case):
        pytest.skip("yanlış çıkan örnek (toplam doğruluk testine bak)")


# Hızlı/özensiz yazım: Türkçe harfsiz, harf eksik, bitişik ("25bin").
TYPO_CASES = [
    ("ders icin 25bin lptop, oyun oynamiyorum", "laptop", None, 25000, {"ders"}, {"oyun"}),
    ("telfon bakiyorum 15 bine kadar", "telefon", None, 15000, set(), set()),
    ("kosu icin kulaklk lazim", "kulaklik", None, None, {"koşu"}, set()),
    ("televizon 30 bin film icin", "televizyon", None, 30000, {"film"}, set()),
    ("dizustu bilgisayar 20k yazilim icin", "laptop", None, 20000, {"yazılım"}, set()),
    ("bilgisyar ariyorum okul icin", "laptop", None, None, {"ders"}, set()),
    ("ANNEM ICIN UCUZ BIR TELEFON", "telefon", None, None, {"basit"}, set()),
    ("airfryer 3bin tl alti", "ev-aleti", None, 3000, set(), set()),
]  # fmt: skip


@pytest.mark.parametrize("case", TYPO_CASES, ids=lambda c: c[0][:40])
def test_typo_tolerance(case):
    assert _matches(case), analyze_rules(case[0])


@pytest.mark.parametrize("text", ["kullanim kolay olsun", "telafi edicem", "televole izledim"])
def test_fuzzy_does_not_invent_category(text):
    assert analyze_rules(text).category is None


def test_dizustu_is_not_min_budget():
    out = analyze_rules("dizüstü 20 bin")
    assert out.budget_min is None and out.budget_max == 20000
