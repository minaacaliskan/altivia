"""Faz 7 · öneri testleri: puan formülü, senaryolar, uydurma kontrolü ve API.

Demo katalog supabase/seed.sql'den okunur (tests/seed_catalog.py). "iPhone 15" yalnızca testte var.
"""

import time

import pytest
from fastapi.testclient import TestClient

from app.analyze.service import AnalyzeService
from app.analyze.weights import feature_weights
from app.cache import TTLCache
from app.config import get_settings
from app.main import create_app, get_recommend_service
from app.ratelimit import RateLimiter, get_limiter
from app.recommend.catalog import CatalogUnavailable, StaticRecommendCatalog, split_rows
from app.recommend.explain import build_reason, normalize_number, summary_is_grounded, template_summary
from app.recommend.features import score_camera, score_cpu, score_feature, score_gpu
from app.recommend.scoring import score_candidates, similarity
from app.recommend.service import RecommendService
from app.schemas import ParsedRequest, RecommendRequest, ReferenceProduct
from tests.conftest import FakeLlm
from tests.seed_catalog import TEST_REFERENCE_ID, seed_rows, with_test_reference

ROWS = seed_rows()

# Async testler anyio eklentisiyle koşar (FastAPI ile birlikte zaten kurulu; yeni kütüphane yok).
pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


class RefCatalog:
    """Analiz adımındaki referans arama: yalnızca test kataloğundaki ürünü tanır."""

    async def find_reference(self, name, category):
        if "iphone 15" in name.lower():
            return ReferenceProduct(product_id=TEST_REFERENCE_ID, label="Apple iPhone 15 128 GB")
        return None


class FakeExplainer:
    """LLM gerekçe yazarı yerine geçer. `texts`: product_id → cümle (ya da callable)."""

    def __init__(self, texts=None, enabled=True):
        self.texts = texts
        self._enabled = enabled
        self.calls = 0

    @property
    def enabled(self):
        return self._enabled

    async def explain(self, reasons, timeout):
        self.calls += 1
        if self.texts is None:
            return None
        if callable(self.texts):
            return {r.product_id: self.texts(r) for r in reasons}
        return self.texts


class DownCatalog:
    async def candidates(self, *args):
        raise CatalogUnavailable("test")


def make_service(explainer=None, catalog=None, rows=None):
    analyzer = AnalyzeService(FakeLlm(), RefCatalog(), TTLCache(600, 100))
    return RecommendService(
        analyzer=analyzer,
        catalog=catalog or StaticRecommendCatalog(rows or with_test_reference(ROWS)),
        explainer=explainer or FakeExplainer(enabled=False),
    )


async def run(text=None, **kw):
    service = kw.pop("service", None) or make_service()
    return await service.recommend(RecommendRequest(text=text, **kw))


def names(resp):
    return [r.product.model_name for r in resp.recommendations]


# ------------------------------------------------------------------ özellik puanları


def test_cpu_tiers_order():
    assert score_cpu("Intel N100") < score_cpu("Core i3") < score_cpu("Core i5")
    assert score_cpu("Ryzen 5") < score_cpu("Ryzen 7") < score_cpu("Core Ultra 7")
    assert score_cpu("Helio G36") < score_cpu("Dimensity 7300") < score_cpu("Snapdragon 8 Gen 3")
    assert score_cpu("bilinmeyen çip") is None  # tahmin yok


def test_capacity_and_units():
    specs = {"RAM": "16 GB", "Depolama": "1 TB SSD", "Ağırlık": "1,3 kg", "Pil": "9 saat"}
    assert score_feature("storage", "laptop", specs) == 75.0  # 1 TB = 1024 GB
    assert score_feature("weight", "laptop", specs) > score_feature("weight", "laptop", {"Ağırlık": "2,3 kg"})
    assert score_feature("battery", "laptop", specs) == 50.0
    assert score_feature("battery", "laptop", {}) is None


def test_gpu_and_camera():
    assert score_gpu("Dahili (UHD)") < score_gpu("RTX 4050") < score_gpu("RTX 4060")
    assert score_camera("13 MP") < score_camera("50 MP") < score_camera("50 MP OIS + 12 MP ultra geniş")


def test_fp_formula_is_documented_weighted_sum():
    _, cands = split_rows([r for r in ROWS if r["category_id"] == "laptop"], None)
    scored = score_candidates(cands, feature_weights("laptop", ["ders"], []))
    assert max(s.efficiency for s in scored) == pytest.approx(100)
    for s in scored:
        assert s.fp == round(0.75 * s.suitability + 0.25 * s.efficiency)
        assert 0 <= s.fp <= 100


def test_missing_feature_marks_partial():
    _, cands = split_rows([r for r in ROWS if r["model_name"] == "Lumen Air 14"], None)
    s = score_candidates(cands, feature_weights("laptop", ["ders"], []))[0]
    assert s.partial and "Pil" in s.missing  # seed'de pil bilgisi yok


def test_excluded_feature_not_counted():
    """'oyun yok' → ekran kartı ağırlığı 0 → GPU zayıflığı ne puanı ne dezavantajı etkiler."""
    _, cands = split_rows([r for r in ROWS if r["category_id"] == "laptop"], None)
    w = feature_weights("laptop", ["ders"], ["oyun"])
    assert w["gpu"] == 0
    a = {s.candidate.model_name: s.suitability for s in score_candidates(cands, w)}
    w2 = {**w, "gpu": 0.5}
    b = {s.candidate.model_name: s.suitability for s in score_candidates(cands, w2)}
    assert a["Lumen Air 14"] != b["Lumen Air 14"]


def test_home_appliance_fp_is_partial_price_only():
    _, cands = split_rows([r for r in ROWS if r["category_id"] == "ev-aleti"], None)
    for s in score_candidates(cands, feature_weights("ev-aleti", [], [])):
        assert s.suitability is None and s.partial


# ------------------------------------------------------------------ senaryo: 25.000 TL ders laptopu


async def test_scenario_student_laptop():
    resp = await run("Öğrenciyim, ders ve yazılım için 25.000 TL'ye kadar laptop, oyun oynamıyorum")
    assert resp.clarification is None
    recs = resp.recommendations
    assert 3 <= len(recs) <= 5
    assert all(r.product.category_id == "laptop" for r in recs)
    assert all(r.best_offer.price <= 25000 for r in recs)
    assert [r.rank for r in recs] == list(range(1, len(recs) + 1))
    assert [r.is_best for r in recs] == [True] + [False] * (len(recs) - 1)
    fps = [r.scores.fp for r in recs]
    assert fps == sorted(fps, reverse=True)
    for r in recs:
        assert r.reason.budget_fit.remaining == pytest.approx(25000 - r.best_offer.price)
        assert r.scores.similarity is None and r.savings is None  # referans yok
        assert r.product.is_demo and r.best_offer.is_demo
        assert not any("Ekran kartı" in w for w in r.reason.weaknesses)  # oyun yok
    # Konsept prototipteki ilk 3 (Lumen, Kora, Vexa) Python'da da ilk 3'te.
    assert set(names(resp)[:3]) == {"Lumen Air 14", "Kora Slim 15", "Vexa Pro 15"}
    assert names(resp)[0] == "Lumen Air 14"
    assert recs[0].reason.summary.startswith("En mantıklı seçim")


async def test_stale_price_is_reported_as_weakness():
    resp = await run("Ders ve yazılım için 25.000 TL'ye kadar laptop, oyun oynamıyorum")
    vexa = next(r for r in resp.recommendations if r.product.model_name == "Vexa Pro 15")
    assert vexa.best_offer.is_stale
    # Pil (8 saat) ders için önemli ve zayıf → önce o yazılır; eski fiyat kartta ayrıca uyarılır.
    assert vexa.reason.weaknesses


# ------------------------------------------------------------------ senaryo: iPhone 15 alternatifi


async def test_scenario_iphone_alternative():
    resp = await run("iPhone 15 almak istiyorum ama daha uygun bir şey olur mu?")
    assert resp.reference is not None and resp.reference.best_offer.price == 52999
    recs = resp.recommendations
    assert recs, "alternatif bulunmalı"
    for r in recs:
        assert r.product.category_id == "telefon"
        assert r.best_offer.price < 52999
        assert r.savings.amount == pytest.approx(52999 - r.best_offer.price)
        assert r.savings.vs_product_id == TEST_REFERENCE_ID
        assert 0.45 <= r.scores.similarity <= 1
        assert r.product.id != TEST_REFERENCE_ID
    # Çok zayıf, temel telefonlar "iPhone 15 alternatifi" sayılmaz.
    assert "Sade S2" not in names(resp)
    assert "iPhone 15" in recs[0].reason.summary and "daha uygun" in recs[0].reason.summary


async def test_reference_without_catalog_match_falls_back_to_category():
    """Referans katalogda yoksa ürün uydurulmaz: kategoriye göre öneri, tasarruf yok."""
    service = make_service(rows=ROWS)  # test referansı yok
    service._analyzer = AnalyzeService(FakeLlm(), RefCatalogNone(), TTLCache(600, 100))
    resp = await service.recommend(RecommendRequest(text="iPhone 15 yerine 20 bine kadar ne alayım, günlük"))
    assert resp.reference is None
    assert all(r.savings is None for r in resp.recommendations)


class RefCatalogNone:
    async def find_reference(self, name, category):
        return None


# ------------------------------------------------------------------ takip butonları (bağlam hatırlanır)


async def test_follow_up_camera_important_changes_ranking():
    service = make_service()
    first = await service.recommend(RecommendRequest(text="Günlük kullanım için 25 bine kadar telefon"))
    second = await service.recommend(RecommendRequest(text="kamera önemli", context=first.parsed))
    assert second.parsed.budget_max == 25000 and second.parsed.category == "telefon"  # bağlam korundu
    assert "fotoğraf" in second.parsed.purposes
    assert names(second)[0] == "Tuna Pro 12"  # kamera odaklı model öne çıkar
    assert names(first) != names(second)


async def test_follow_up_cheaper_lowers_budget():
    service = make_service()
    first = await service.recommend(RecommendRequest(text="Ders için 25.000 TL laptop"))
    second = await service.recommend(RecommendRequest(text="daha ucuz olsun", context=first.parsed))
    assert second.parsed.budget_max < 25000
    assert all(r.best_offer.price <= second.parsed.budget_max for r in second.recommendations)


# ------------------------------------------------------------------ süzgeçler ve boş durum


async def test_must_have_wireless_filters_wired():
    resp = await run(parsed=ParsedRequest(category="kulaklik", purposes=["müzik"], must_have=["kablosuz"]))
    assert resp.recommendations
    assert "Stüdyo S1" not in names(resp) and "Oyun X" not in names(resp)


async def test_must_have_active_noise_cancelling():
    resp = await run(parsed=ParsedRequest(category="kulaklik", purposes=["seyahat"], must_have=["gürültü engelleme"]))
    assert set(names(resp)) == {"Tempo Air", "Sessiz Pro"}


async def test_empty_budget_returns_cheapest_hint():
    resp = await run(parsed=ParsedRequest(category="telefon", purposes=["günlük"], budget_max=3000))
    assert resp.recommendations == []
    assert resp.cheapest_in_category.price == 4799  # Sade S2, katalogdan


async def test_clarification_first_no_recommendations():
    resp = await run("telefon bakıyorum")
    assert resp.clarification is not None and resp.recommendations == []


async def test_smalltalk_has_reply_and_no_recommendations():
    resp = await run("merhaba")
    assert resp.reply and resp.recommendations == []


async def test_limit_respected():
    resp = await run(parsed=ParsedRequest(category="laptop", purposes=["ders"]), limit=2)
    assert len(resp.recommendations) == 2


# ------------------------------------------------------------------ uydurma kontrolü (güvenlik)


def _grounded_text(r):
    return f"{r.label} bütçene uygun, F/P puanı {r.fp}."


async def test_llm_summary_kept_when_grounded():
    explainer = FakeExplainer(_grounded_text)
    resp = await run(parsed=ParsedRequest(category="laptop", purposes=["ders"], budget_max=25000), service=make_service(explainer))
    assert resp.source == "llm" and resp.fallback_used is False
    first = resp.recommendations[0]
    assert first.reason.summary == f"{first.product.model_name} bütçene uygun, F/P puanı {first.scores.fp}."


async def test_llm_invented_price_is_rejected():
    explainer = FakeExplainer(lambda r: f"{r.label} sadece 9.999 TL, kaçırma!")
    resp = await run(parsed=ParsedRequest(category="laptop", purposes=["ders"], budget_max=25000), service=make_service(explainer))
    assert resp.fallback_used is True and resp.source == "rules"
    for rec in resp.recommendations:
        assert "9.999" not in rec.reason.summary


async def test_llm_other_product_name_is_rejected():
    explainer = FakeExplainer(lambda r: "Arda Yaratıcı 16 kadar güçlü bir seçim.")
    resp = await run(parsed=ParsedRequest(category="laptop", purposes=["ders"]), service=make_service(explainer))
    assert all("Arda" not in r.reason.summary or r.product.model_name == "Arda Yaratıcı 16" for r in resp.recommendations)


async def test_llm_invented_percentage_rejected_but_real_one_kept():
    service = make_service(FakeExplainer(lambda r: f"%{r.similarity_pct} benzer ve {r.label} çok iyi."))
    ok = await service.recommend(RecommendRequest(text="iPhone 15 yerine daha uygun ne var?"))
    assert ok.source == "llm"
    bad = make_service(FakeExplainer(lambda r: "%99 benzer, kesin al."))
    resp = await bad.recommend(RecommendRequest(text="iPhone 15 yerine daha uygun ne var?"))
    assert all("%99" not in r.reason.summary for r in resp.recommendations)


def test_template_summaries_are_always_grounded():
    """Şablon cümleler de aynı uydurma kontrolünden geçer (kendi kuralımıza biz de uyuyoruz)."""
    rows = [r for r in with_test_reference(ROWS) if r["category_id"] == "telefon"]
    ref_cand, cands = split_rows(rows, TEST_REFERENCE_ID)
    weights = feature_weights("telefon", ["günlük"], [])
    scored = score_candidates(cands, weights)
    ref = score_candidates([ref_cand], weights)[0]
    labels = [x.candidate.label for x in scored]
    for i, s in enumerate(scored):
        s.similarity = similarity(ref, s)
        for reference, budget in ((None, 20000), (ref, None)):
            r = build_reason(s, weights, rank=i + 1, budget_max=budget, reference=reference)
            assert summary_is_grounded(template_summary(r), r, labels)


def test_number_normalization():
    assert normalize_number("23.499") == "23499"
    assert normalize_number("1,3") == "1,3"
    assert normalize_number("5.3") == "5,3"


async def test_llm_skipped_when_disabled():
    explainer = FakeExplainer(enabled=False)
    resp = await run(parsed=ParsedRequest(category="laptop", purposes=["ders"]), service=make_service(explainer))
    assert resp.source == "rules" and resp.fallback_used is False


# ------------------------------------------------------------------ API


@pytest.fixture
def api(settings):
    app = create_app()
    service = make_service()
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_recommend_service] = lambda: service
    limiter = RateLimiter(settings.rate_limit_per_minute)
    app.dependency_overrides[get_limiter] = lambda: limiter
    return TestClient(app)


def test_api_recommend_text(api):
    started = time.perf_counter()
    res = api.post("/v1/recommend", json={"text": "Ders ve yazılım için 25 bine kadar laptop, oyun yok"})
    elapsed = time.perf_counter() - started
    assert res.status_code == 200
    body = res.json()
    assert body["recommendations"][0]["is_best"] is True
    assert body["recommendations"][0]["scores"]["fp"] > 0
    assert elapsed < 6  # hedef: öneri < 6 sn (kurallı yol, LLM'siz)


def test_api_recommend_parsed(api):
    parsed = {"category": "telefon", "budget_max": 20000, "purposes": ["günlük"], "must_have": [],
              "exclude": [], "reference_product": None, "budget_min": None, "currency": "TRY"}
    res = api.post("/v1/recommend", json={"parsed": parsed, "limit": 3})
    assert res.status_code == 200 and len(res.json()["recommendations"]) == 3


@pytest.mark.parametrize(
    "body",
    [
        {"text": "laptop", "parsed": {"category": "laptop"}},  # ikisi birden
        {},  # hiçbiri
        {"text": "laptop", "limit": 6},
        {"text": "laptop", "bilinmeyen": 1},
    ],
)
def test_api_recommend_invalid(api, body):
    assert api.post("/v1/recommend", json=body).status_code in (400, 422)


def test_api_recommend_text_too_long(api):
    res = api.post("/v1/recommend", json={"text": "a" * 501})
    assert res.status_code == 422 and res.json()["error"]["code"] == "METIN_COK_UZUN"


def test_api_catalog_down_is_503(settings):
    app = create_app()
    service = make_service(catalog=DownCatalog())
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_recommend_service] = lambda: service
    res = TestClient(app).post("/v1/recommend", json={"text": "Ders için 25 bin laptop"})
    assert res.status_code == 503 and res.json()["error"]["code"] == "SERVIS_MESGUL"
