"""Faz 8 · Veri kaynakları: eşleştirme, fiyat okuma, akış adaptörü, güncelleme işi (sahte veritabanıyla)."""

import json
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest

from scripts.update_prices import load_feed_sources, run_source, safe_error
from sources.base import (
    FetchStats,
    ProductRef,
    RateLimited,
    RateLimiter,
    Source,
    SourceConfigError,
    SourceError,
    SourceOffer,
    offer_problem,
    parse_price,
)
from sources.demo import BaseOffer, DemoSource, demo_price
from sources.feed import FeedConfig, FeedSource
from sources.matching import find_product, match_offer, normalize_code, normalize_gtin

NOW = datetime(2026, 12, 19, 12, 0, tzinfo=UTC)
LIVE = "www.ornek-magaza.com.tr"

PHONE = ProductRef("p1", "Mira", "Mira Ultra", model_code="MU-256", variant="256 GB Siyah", gtin="8690000000012")
PHONE_128 = ProductRef("p2", "Mira", "Mira Ultra", model_code="MU-128", variant="128 GB Siyah", gtin=None)
LAPTOP = ProductRef("p3", "Lumen", "Lumen Air 14", model_code="LA14-R5", variant=None, gtin=None)
PRODUCTS = [PHONE, PHONE_128, LAPTOP]


def offer(**kw) -> SourceOffer:
    base = dict(
        price=Decimal("49999.00"),
        currency="TRY",
        url=f"https://{LIVE}/p/1",
        checked_at=NOW,
        source="feed:test",
    )
    base.update(kw)
    return SourceOffer(**base)


# ------------------------------------------------------------------ eşleştirme
def test_gtin_normalize_and_check_digit():
    assert normalize_gtin("8690000000012") == "08690000000012"
    assert normalize_gtin("869-0000-000012") == "08690000000012"
    assert normalize_gtin("8690000000019") is None  # kontrol hanesi yanlış
    assert normalize_gtin("123") is None
    assert normalize_code(" sm-a556b/ds ") == "SMA556BDS"


def test_match_by_gtin_wins_over_everything():
    m = match_offer(offer(gtin="8690000000012", model_code="BAŞKA", brand="Başka"), PHONE)
    assert m.matched and m.by == "gtin"
    assert not match_offer(offer(gtin="5901234123457", model_code="MU-256", brand="Mira"), PHONE).matched


def test_match_by_model_code_needs_brand_and_variant():
    ok = offer(model_code="mu 256", brand="MIRA", variant="256 gb  siyah")
    assert match_offer(ok, PHONE.__class__(**{**PHONE.__dict__, "gtin": None})).matched
    no_variant = offer(model_code="MU-256", brand="Mira", variant=None)
    assert not match_offer(no_variant, PHONE.__class__(**{**PHONE.__dict__, "gtin": None})).matched
    other_brand = offer(model_code="LA14-R5", brand="Lumenn")
    assert not match_offer(other_brand, LAPTOP).matched


def test_name_similarity_alone_never_matches():
    m = match_offer(offer(model_name="Lumen Air 14", brand="Lumen"), LAPTOP)
    assert not m.matched and "ada göre" in m.reason


def test_find_product_ambiguous_returns_none():
    twin = ProductRef("p9", "Lumen", "Lumen Air 14 (kopya)", model_code="LA14R5")
    assert find_product(offer(model_code="LA14-R5", brand="Lumen"), [LAPTOP, twin]) is None
    assert find_product(offer(model_code="LA14-R5", brand="Lumen"), PRODUCTS) == LAPTOP


# ------------------------------------------------------------------ fiyat ve kayıt kontrolü
@pytest.mark.parametrize(
    "raw,expected",
    [
        ("24.999,90", "24999.90"),
        ("24999,90", "24999.90"),
        ("24.999", "24999.00"),
        ("1.249.000 TL", "1249000.00"),
        ("24999.9", "24999.90"),
        (24999, "24999.00"),
        ("₺ 1.299,00", "1299.00"),
        ("24,999", None),  # belirsiz → tahmin yok
        ("yok", None),
        (None, None),
        ("NaN", None),
    ],
)
def test_parse_price(raw, expected):
    got = parse_price(raw)
    assert (None if got is None else str(got)) == expected


def test_offer_problem_rules():
    assert offer_problem(offer(), LIVE, NOW) is None
    assert offer_problem(offer(price=Decimal("0")), LIVE, NOW) == "fiyat geçersiz"
    assert offer_problem(offer(currency="tl"), LIVE, NOW) == "para birimi geçersiz"
    assert offer_problem(offer(url="http://" + LIVE + "/p"), LIVE, NOW) == "link mağazanın alan adında değil"
    assert offer_problem(offer(url="https://kotu.example.com/p"), LIVE, NOW) == "link mağazanın alan adında değil"
    assert offer_problem(offer(url=f"https://{LIVE}.kotu.com/p"), LIVE, NOW) == "link mağazanın alan adında değil"
    assert offer_problem(offer(checked_at=NOW + timedelta(hours=1)), LIVE, NOW) == "zaman damgası gelecekte"
    assert offer_problem(offer(checked_at=datetime(2026, 12, 19)), LIVE, NOW) is not None


def test_rate_limiter_waits_between_requests():
    t = [0.0]
    slept = []

    def sleep(s):
        slept.append(round(s, 2))
        t[0] += s

    lim = RateLimiter(1.0, clock=lambda: t[0], sleep=sleep)
    lim.wait()
    t[0] += 0.25
    lim.wait()
    lim.wait()
    assert slept == [0.75, 1.0]


def test_safe_error_hides_url_tokens():
    msg = safe_error(SourceError("indirilemedi: https://feeds.ag.com/urunler.csv?token=GIZLI123"))
    assert "GIZLI123" not in msg and "feeds.ag.com" in msg


# ------------------------------------------------------------------ akış (feed) yapılandırması
CONF = {
    "type": "feed",
    "name": "test-ag",
    "permission": "affiliate",
    "terms_url": "https://ag.example.com/sartlar",
    "terms_checked_on": "2026-12-19",
    "store_domain": LIVE,
    "format": "csv",
    "location": "feed.csv",
}


def test_feed_config_requires_documented_terms():
    assert FeedConfig.from_dict(CONF).terms_checked_on == date(2026, 12, 19)
    for missing in ("terms_url", "terms_checked_on", "permission"):
        with pytest.raises(SourceConfigError):
            FeedConfig.from_dict({**CONF, missing: ""})
    with pytest.raises(SourceConfigError):
        FeedConfig.from_dict({**CONF, "permission": "scraping"})


def test_feed_config_url_rules():
    with pytest.raises(SourceConfigError):  # http
        FeedConfig.from_dict({**CONF, "location": "http://feeds.ag.com/a.csv", "feed_host": "feeds.ag.com"})
    with pytest.raises(SourceConfigError):  # izin verilmeyen alan adı
        FeedConfig.from_dict({**CONF, "location": "https://baska.com/a.csv", "feed_host": "feeds.ag.com"})
    cfg = FeedConfig.from_dict(
        {**CONF, "location": "", "location_env": "FEED_X", "feed_host": "feeds.ag.com"},
        env={"FEED_X": "https://feeds.ag.com/a.csv?token=1"},
    )
    assert cfg.location.endswith("token=1")
    assert FeedConfig.from_dict({**CONF, "min_interval_hours": 0.1}).min_interval_hours == 1.0


CSV = (
    "gtin;model_code;brand;title;variant;price;currency;url;in_stock;updated_at\n"
    f"8690000000012;MU-256;Mira;Mira Ultra 256;256 GB Siyah;48.999,00;TL;https://{LIVE}/mira-256;stokta;2026-12-19T10:00:00Z\n"
    f";LA14-R5;Lumen;Lumen Air 14;;23.499;TRY;https://{LIVE}/lumen;0;\n"
    f";MU-128;Mira;Mira Ultra 128;128 GB Mavi;39999;TRY;https://{LIVE}/mira-128;1;\n"
    f";;Mira;Mira bozuk satır;;;TRY;https://{LIVE}/x;1;\n"
)


def test_feed_source_parses_and_indexes_once():
    calls = []
    src = FeedSource(FeedConfig.from_dict(CONF), fetch_bytes=lambda loc: calls.append(loc) or CSV.encode(), now=lambda: NOW)
    got = src.fetch_offers(PHONE)
    assert len(got) == 1 and got[0].price == Decimal("48999.00") and got[0].currency == "TRY"
    assert got[0].in_stock is True and got[0].checked_at == datetime(2026, 12, 19, 10, tzinfo=UTC)
    lap = src.fetch_offers(LAPTOP)
    assert lap[0].price == Decimal("23499.00") and lap[0].in_stock is False and lap[0].checked_at == NOW
    assert len(calls) == 1 and src.requests == 1  # akış bir kez indirildi
    assert src.bad_rows == 1


def test_feed_json_format():
    data = {"products": [{"gtin": "8690000000012", "price": 1000, "url": f"https://{LIVE}/a"}]}
    src = FeedSource(FeedConfig.from_dict({**CONF, "format": "json"}), fetch_bytes=lambda _: json.dumps(data).encode())
    assert src.fetch_offers(PHONE)[0].price == Decimal("1000.00")


def test_load_feed_sources_missing_file_is_empty(tmp_path):
    assert load_feed_sources(tmp_path / "yok.json") == []
    p = tmp_path / "s.json"
    p.write_text(json.dumps({"sources": [{**CONF, "enabled": False}, CONF]}), encoding="utf-8")
    assert [s.name for s in load_feed_sources(p)] == ["feed:test-ag"]
    p.write_text(json.dumps({"sources": [{**CONF, "terms_url": ""}]}), encoding="utf-8")
    with pytest.raises(SourceConfigError):
        load_feed_sources(p)


# ------------------------------------------------------------------ güncelleme işi
class FakeDb:
    def __init__(self, stores):
        self._stores = stores
        self.inserted = []
        self.runs = {}
        self.status = {}

    def stores(self):
        return self._stores

    def products(self):
        return PRODUCTS

    def base_offers(self, store_id):
        return {}

    def start_run(self, store_id, source):
        rid = len(self.runs) + 1
        self.runs[rid] = {"store_id": store_id, "source": source}
        return rid

    def finish_run(self, run_id, status, stats: FetchStats, error):
        self.runs[run_id].update(status=status, stats=stats, error=error)

    def insert_offers(self, rows):
        self.inserted += rows

    def set_store_status(self, store_id, status, run_at):
        self.status[store_id] = (status, run_at)


STORES = {
    LIVE: {"id": "s-live", "domain": LIVE, "source_type": "feed", "is_active": True, "last_run_at": None},
    "demo-a.altivia.local": {
        "id": "s-demo",
        "domain": "demo-a.altivia.local",
        "source_type": "demo",
        "is_active": True,
        "last_run_at": None,
    },
}

NO_WAIT = RateLimiter(0)


def feed_source(text=CSV):
    return FeedSource(FeedConfig.from_dict(CONF), fetch_bytes=lambda _: text.encode(), now=lambda: NOW)


def test_run_writes_only_matched_offers():
    db = FakeDb(STORES)
    res = run_source(feed_source(), db, STORES, PRODUCTS, now=NOW, limiter=NO_WAIT)
    assert res.status == "ok"
    by_product = {r["product_id"]: r for r in db.inserted}
    # PHONE: GTIN ile · LAPTOP: model kodu + marka (varyant ikisinde de yok) · PHONE_128: varyant farklı → yazılmaz
    assert set(by_product) == {"p1", "p3"}
    assert by_product["p1"]["is_demo"] is False and by_product["p1"]["store_id"] == "s-live"
    assert by_product["p1"]["source"] == "feed:test-ag"
    assert res.stats.unmatched == 1 and res.stats.offers_written == 2
    assert db.runs[1]["status"] == "ok" and db.status["s-live"][0] == "ok"


def test_run_respects_min_interval_unless_forced():
    stores = {**STORES, LIVE: {**STORES[LIVE], "last_run_at": (NOW - timedelta(hours=2)).isoformat()}}
    db = FakeDb(stores)
    assert run_source(feed_source(), db, stores, PRODUCTS, now=NOW, limiter=NO_WAIT).status == "skipped"
    assert db.inserted == [] and db.runs == {}
    assert run_source(feed_source(), db, stores, PRODUCTS, now=NOW, force=True, limiter=NO_WAIT).status == "ok"


def test_run_refuses_demo_live_mix_and_unknown_store():
    db = FakeDb(STORES)
    demo_to_live = DemoSource(LIVE, {"p1": BaseOffer(Decimal("100"), "TRY", f"https://{LIVE}/a")})
    assert run_source(demo_to_live, db, STORES, PRODUCTS, now=NOW).status == "skipped"
    live_to_demo = feed_source()
    live_to_demo.store_domain = "demo-a.altivia.local"
    assert run_source(live_to_demo, db, STORES, PRODUCTS, now=NOW).status == "skipped"
    unknown = feed_source()
    unknown.store_domain = "bilinmeyen.com"
    assert run_source(unknown, db, STORES, PRODUCTS, now=NOW).status == "skipped"
    assert db.inserted == []


def test_run_error_keeps_old_prices_and_marks_store():
    class Broken(Source):
        name, store_domain = "feed:bozuk", LIVE

        def fetch_offers(self, product):
            raise SourceError("bağlantı koptu https://x.com/a?token=GIZLI")

    db = FakeDb(STORES)
    res = run_source(Broken(), db, STORES, PRODUCTS, now=NOW, limiter=NO_WAIT)
    assert res.status == "error" and db.inserted == []
    assert db.status["s-live"] == ("error", NOW)  # → current_offers.is_stale eski fiyatları işaretler
    assert "GIZLI" not in db.runs[1]["error"]


def test_run_stops_at_rate_limit_and_keeps_collected():
    class Limited(Source):
        name, store_domain = "feed:sinirli", LIVE
        min_seconds_between_requests = 0

        def fetch_offers(self, product):
            self.requests += 1
            if self.requests > 1:
                raise RateLimited("429")
            return [offer(gtin=PHONE.gtin)]

    db = FakeDb(STORES)
    src = Limited()
    res = run_source(src, db, STORES, PRODUCTS, now=NOW, limiter=NO_WAIT)
    assert res.status == "partial" and len(db.inserted) == 1 and src.requests == 2  # 3. ürün sorulmadı


def test_run_rejects_foreign_links_and_product_id_from_live_source():
    class Sneaky(Source):
        name, store_domain = "feed:sinsi", LIVE

        def fetch_offers(self, product):
            return [
                offer(gtin=PHONE.gtin, url="https://kotu.example.com/p"),
                offer(product_id=product.id),  # canlı kaynak eşleştirmeyi atlayamaz
            ]

    db = FakeDb(STORES)
    res = run_source(Sneaky(), db, STORES, PRODUCTS, now=NOW, limiter=NO_WAIT)
    assert db.inserted == [] and res.stats.rejected == 3 and res.stats.unmatched == 3


def test_dry_run_writes_nothing():
    db = FakeDb(STORES)
    res = run_source(feed_source(), db, STORES, PRODUCTS, now=NOW, dry_run=True, limiter=NO_WAIT)
    assert res.status == "ok" and db.inserted == [] and db.runs == {} and db.status == {}
    assert "yazılacak" in res.message


# ------------------------------------------------------------------ demo kaynak
def test_demo_price_is_bounded_and_deterministic():
    base = Decimal("23499")
    p1 = demo_price(base, "p1", "demo-a.altivia.local", "2026-12-19-2")
    assert p1 == demo_price(base, "p1", "demo-a.altivia.local", "2026-12-19-2")
    assert abs(p1 - base) <= base * Decimal("0.015") + 10
    assert str(p1).endswith("9.00")


def test_demo_source_end_to_end_marks_demo():
    db = FakeDb(STORES)
    src = DemoSource(
        "demo-a.altivia.local",
        {"p3": BaseOffer(Decimal("23499"), "TRY", "https://demo-a.altivia.local/urun/lumen-air-14")},
        now=lambda: NOW,
    )
    res = run_source(src, db, STORES, PRODUCTS, now=NOW)
    assert res.status == "ok" and len(db.inserted) == 1
    row = db.inserted[0]
    assert row["is_demo"] is True and row["product_id"] == "p3" and row["source"] == "demo-guncelleme"
