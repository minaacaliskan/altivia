"""Genel (katalog) F/P puanı ve puanlama betiğinin SQL çıktısı."""

from scripts.score_products import scores_from_rows, to_sql
from tests.seed_catalog import seed_rows

ROWS = seed_rows()
SCORES = scores_from_rows(ROWS)
BY_NAME = {r["model_name"]: SCORES[r["id"]] for r in ROWS}


def test_every_product_scored_in_range():
    assert set(SCORES) == {r["id"] for r in ROWS}
    for fp, _ in SCORES.values():
        assert fp is None or 0 <= fp <= 10


def test_home_appliances_get_no_score():
    """Süpürge ile kahve makinesini yalnızca fiyatla kıyaslamak yanıltıcı → puan yok."""
    for r in ROWS:
        if r["category_id"] == "ev-aleti":
            assert SCORES[r["id"]] == (None, True)


def test_thin_category_is_partial():
    """Kulaklıkta yalnızca pil ve gürültü engelleme ölçülebiliyor → puan kısmi."""
    for r in ROWS:
        if r["category_id"] == "kulaklik":
            assert SCORES[r["id"]][1] is True


def test_missing_spec_is_partial_and_full_data_is_not():
    assert BY_NAME["Lumen Air 14"][1] is True  # pil bilgisi yok
    assert BY_NAME["Vexa Pro 15"][1] is False


def test_better_value_scores_higher_within_category():
    # Aynı RAM/depolama sınıfında daha güçlü işlemci ve ekran → daha yüksek puan
    assert BY_NAME["Lima X5"][0] > BY_NAME["Lima X5 Lite"][0] > BY_NAME["Sade S2"][0]


def test_sql_output():
    sql = to_sql({"a": (5.5, False), "b": (None, True)}, {"a": "X", "b": "Y"})
    assert "fp_score = 5.5, fp_partial = false where id = 'a';  -- X" in sql
    assert "fp_score = null, fp_partial = true where id = 'b';" in sql
