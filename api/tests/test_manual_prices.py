"""Elle yazılan gerçek fiyatlar: doğrulama ve SQL üretimi. Ağ ve veritabanı kullanılmaz."""

import json
from datetime import date
from decimal import Decimal

import pytest

from app.recommend.features import SPEC_KEYS, score_cpu, score_feature
from scripts.manual_prices import PRODUCTS, RowError, build_sql, parse_date, parse_price, parse_url, read_prices

TODAY = date(2026, 12, 22)
CATALOG = json.loads(PRODUCTS.read_text(encoding="utf-8"))["products"]


@pytest.mark.parametrize(
    "text,value",
    [("24.999 TL", "24999"), ("24.999,90", "24999.90"), ("24999", "24999"), ("₺124.999", "124999"), ("24999,5", "24999.5")],
)
def test_price(text, value):
    assert parse_price(text) == Decimal(value)


@pytest.mark.parametrize("text", ["", "24.99", "999", "12 x 2.083", "ücretsiz", "9.999.999"])
def test_bad_price_is_rejected(text):
    with pytest.raises(RowError):
        parse_price(text)


def test_date():
    assert parse_date("22.12.2026", TODAY) == parse_date("2026-12-22", TODAY) == TODAY
    for bad in ("23.12.2026", "31.02.2026", "dün"):
        with pytest.raises(RowError):
            parse_date(bad, TODAY)


def test_url():
    assert parse_url("https://www.Magaza.com.tr/p/1?utm=x") == ("https://www.magaza.com.tr/p/1", "www.magaza.com.tr")
    for bad in ("http://magaza.com/1", "magaza.com", "https://a@b.com/x", "https://www.akakce.com/x", "https://cimri.com/x"):
        with pytest.raises(RowError):
            parse_url(bad)


def test_csv_reports_every_bad_row_and_skips_empty(tmp_path):
    f = tmp_path / "p.csv"
    f.write_text(
        "kod,magaza,fiyat,link,tarih\nTEL-01,A,,,\nTEL-02,A,20.999,https://a.com/1,22.12.2026\n"
        "TEL-99,A,20.999,https://a.com/1,22.12.2026\nTEL-03,,20.999,https://a.com/1,22.12.2026\n",
        encoding="utf-8",
    )
    prices, errors = read_prices(f, {"TEL-01", "TEL-02", "TEL-03"}, TODAY)
    assert [p.code for p in prices] == ["TEL-02"] and len(errors) == 2


def test_sql_only_adds_priced_products_and_hides_demo(tmp_path):
    f = tmp_path / "p.csv"
    f.write_text("kod,magaza,fiyat,link,tarih\nTEL-02,D'Mağaza,20.999,https://a.com/1,22.12.2026\n", encoding="utf-8")
    prices, _ = read_prices(f, {"TEL-02"}, TODAY)
    sql = build_sql(CATALOG, prices, "")
    assert "Galaxy A17 5G" in sql and "iPhone" not in sql
    assert "D''Mağaza" in sql  # tırnak kaçışı
    assert "'manual', false" in sql and "source_type = 'demo'" in sql


def test_every_real_product_is_readable():
    assert len({p["code"] for p in CATALOG}) == len(CATALOG) == 20
    for p in CATALOG:
        assert p["spec_source"].startswith("https://")
        keys = SPEC_KEYS[p["category"]]
        for feature, label in keys.items():
            if label in p["specs"]:  # yazılı her özellik puanlanabilmeli
                assert score_feature(feature, p["category"], p["specs"]) is not None, (p["code"], label)


def test_new_cpu_names():
    assert score_cpu("Exynos 1330") < score_cpu("Exynos 1480") < score_cpu("Exynos 1680") < score_cpu("Exynos 2400")
    assert score_cpu("Helio G81") < score_cpu("Helio G200-Ultra")
    assert score_cpu("Ryzen AI 7 350") == score_cpu("Ryzen 7")
