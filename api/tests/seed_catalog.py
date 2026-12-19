"""Testler için demo katalog: supabase/seed.sql dosyasındaki ürün ve fiyatları okur.

Neden: Testler gerçek demo veriyle aynı ürünlerle koşsun; iki ayrı kopya tutmayalım.
Her ürün için en düşük fiyatlı teklif seçilir (RPC'deki `current_offers` mantığı gibi).
"""

import json
import re
from pathlib import Path

SEED = Path(__file__).resolve().parents[2] / "supabase" / "seed.sql"

_PRODUCT = re.compile(
    r"\('([0-9a-f-]{36})', '([a-z-]+)', '([^']*)', '([^']*)', '([^']*)', '(\{[^']*\})'::jsonb, true\)"
)
_OFFER = re.compile(
    r"\('([0-9a-f-]{36})', \(select id from public\.stores where domain = '([^']+)'\), "
    r"([\d.]+), 'TRY', '([^']+)', now\(\) - interval '(\d+) hours'"
)
_STORE_NAMES = {
    "demo-a.altivia.local": "Örnek Satıcı A",
    "demo-b.altivia.local": "Örnek Satıcı B",
    "demo-c.altivia.local": "Örnek Satıcı C",
}


def seed_rows() -> list[dict]:
    text = SEED.read_text(encoding="utf-8")
    products = {
        m.group(1): {
            "id": m.group(1),
            "category_id": m.group(2),
            "brand": m.group(3),
            "model_name": m.group(4),
            "variant": None,
            "summary": m.group(5),
            "image_url": None,
            "is_demo": True,
            "specs": json.loads(m.group(6)),
        }
        for m in _PRODUCT.finditer(text)
    }
    best: dict[str, dict] = {}
    for m in _OFFER.finditer(text):
        pid, domain, price, url, hours = m.groups()
        offer = {
            "best_price": float(price),
            "best_currency": "TRY",
            "best_store": _STORE_NAMES[domain],
            "best_url": url,
            "best_checked_at": f"{hours} saat önce",
            "best_is_demo": True,
            "best_is_stale": int(hours) > 7 * 24,
            "best_source": "demo-seed",
        }
        if pid not in best or offer["best_price"] < best[pid]["best_price"]:
            best[pid] = offer
    rows = [{**p, **best[pid], "vector_similarity": None} for pid, p in products.items() if pid in best]
    assert len(rows) >= 30, "seed.sql okunamadı"
    return rows


# Contract örneğindeki gibi bir referans ürün. YALNIZCA TESTTE var (katalogda değil); fiyat örnektir.
TEST_REFERENCE_ID = "00000000-0000-4000-8000-000000000015"


def with_test_reference(rows: list[dict]) -> list[dict]:
    ref = {
        "id": TEST_REFERENCE_ID,
        "category_id": "telefon",
        "brand": "Apple",
        "model_name": "iPhone 15",
        "variant": "128 GB",
        "summary": "Test için referans ürün.",
        "image_url": None,
        "is_demo": True,
        "specs": {
            "İşlemci": "A16 Bionic",
            "RAM": "6 GB",
            "Depolama": "128 GB",
            "Ekran": "6,1\" OLED",
            "Kamera": "48 MP OIS + 12 MP ultra geniş",
            "Pil": "3349 mAh",
        },
        "best_price": 52999.0,
        "best_currency": "TRY",
        "best_store": "Örnek Satıcı A",
        "best_url": "https://demo-a.altivia.local/urun/test-referans",
        "best_checked_at": "2 saat önce",
        "best_is_demo": True,
        "best_is_stale": False,
        "best_source": "test",
        "vector_similarity": None,
    }
    return [*rows, ref]


# ------------------------------------------------------------------ Faz 8: yeni kategoriler
FAZ8 = Path(__file__).resolve().parents[2] / "supabase" / "migrations" / "20261220100100_faz8_yeni_kategoriler.sql"
_S = r"((?:[^']|'')*)"
_FAZ8_PRODUCT = re.compile(
    rf"\('([0-9a-f-]{{36}})', '([a-z-]+)', '{_S}', '{_S}', '{_S}', '{_S}'::jsonb, true, ([\d.]+|null), (true|false)\)"
)
_FAZ8_OFFER = re.compile(r"\('([0-9a-f-]{36})', '([a-z.-]+)', ([\d.]+), '([a-z0-9-]+)', (\d+)\)")


def faz8_rows() -> list[dict]:
    """Makyaj, cilt bakımı, giyim, ayakkabı demo ürünleri (migration dosyasından, tek kopya)."""
    text = FAZ8.read_text(encoding="utf-8")
    un = lambda s: s.replace("''", "'")  # noqa: E731
    products = {
        m.group(1): {
            "id": m.group(1),
            "category_id": m.group(2),
            "brand": un(m.group(3)),
            "model_name": un(m.group(4)),
            "variant": None,
            "summary": un(m.group(5)),
            "image_url": None,
            "is_demo": True,
            "specs": json.loads(un(m.group(6))),
        }
        for m in _FAZ8_PRODUCT.finditer(text)
    }
    best: dict[str, dict] = {}
    for m in _FAZ8_OFFER.finditer(text):
        pid, domain, price, slug, hours = m.groups()
        offer = {
            "best_price": float(price),
            "best_currency": "TRY",
            "best_store": _STORE_NAMES[domain],
            "best_url": f"https://{domain}/urun/{slug}",
            "best_checked_at": f"{hours} saat önce",
            "best_is_demo": True,
            "best_is_stale": int(hours) > 7 * 24,
            "best_source": "demo-seed",
        }
        if pid not in best or offer["best_price"] < best[pid]["best_price"]:
            best[pid] = offer
    rows = [{**p, **best[pid], "vector_similarity": None} for pid, p in products.items() if pid in best]
    assert len(rows) >= 20, "faz 8 migration okunamadı"
    return rows
