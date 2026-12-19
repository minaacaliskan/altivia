"""Öneri akışı (`POST /v1/recommend`):

  ölçütler (metin → AnalyzeService ya da kullanıcının düzelttiği `parsed`)
  → adaylar (veritabanı: kategori + bütçe; referans varsa ondan ucuz olanlar)
  → zorunlu özellik süzgeci → puanlar (formül) → sıralama → gerekçe (veri → şablon / LLM cümlesi)

Kurallar: ürün/fiyat yalnızca veritabanından; puanı LLM üretmez; doğrulanamayan cümle gösterilmez.
Toplam süre 10 sn sınırının altında tutulur (LLM'e kalan süre kadar izin verilir).
"""

import re
import logging
import time
from datetime import UTC, datetime

from app.analyze.service import AnalyzeService, build_chips, build_clarification
from app.analyze.text import fold, tr_lower
from app.analyze.weights import feature_weights
from app.recommend.catalog import CatalogUnavailable, RecommendCatalog
from app.recommend.explain import LlmExplainer, build_reason, summary_is_grounded, template_summary
from app.recommend.scoring import Candidate, Scored, score_candidates, similarity
from app.errors import ApiError
from app.schemas import (
    AnalyzeRequest,
    BudgetFit,
    Money,
    OfferOut,
    ProductOut,
    Reason,
    Recommendation,
    RecommendRequest,
    RecommendResponse,
    ReferenceInfo,
    Savings,
    Scores,
)

log = logging.getLogger("altivia.api")

TOTAL_BUDGET_SECONDS = 9.5  # sözleşme: sunucu 10 sn içinde cevap verir
LLM_EXPLAIN_MAX_SECONDS = 4.0
# Referanslı istekte sıralama: benzerlik ve F/P birlikte (yalnızca ad benzerliği değil).
REF_SIMILARITY_WEIGHT = 0.6
REF_MIN_SIMILARITY = 0.45  # bundan az benzeyen ürün "alternatif" sayılmaz

# Zorunlu özellik → üründe aranacak ifadeler (özellik metni + kısa açıklama içinde).
# Listede olmayan bir istek doğrulanamaz; o istek için ürün elenmez (bilgi yoksa tahmin yok).
MUST_HAVE_PATTERNS: dict[str, list[str]] = {
    "kablosuz": ["bluetooth", "kablosuz", "wireless"],
    "bluetooth": ["bluetooth"],
    "5g": ["5g"],
    "oled": ["oled"],
    "amoled": ["amoled"],
    "4k": ["4k"],
    "ssd": ["ssd"],
}


def _norm(text: str) -> str:
    return fold(tr_lower(text))


# Faz 8: güzellik ve moda istekleri ürünün kendi özellik alanıyla doğrulanır.
# (özellik adı, üründe aranan ifadeler). Ürünün o alanı yoksa doğrulanamaz → ürün elenmez (tahmin yok).
_SKIN_TYPES = {
    "yağlı cilt": ["yagli"],
    "kuru cilt": ["kuru"],
    "karma cilt": ["karma"],
    "hassas cilt": ["hassas"],
    "akneye eğilimli": ["akne", "yagli"],
}
_ALL_SKIN = ["tum cilt", "tum ciltler", "her cilt", "tum"]
_SPEC_CONTAINS: dict[str, tuple[str, list[str]]] = {
    "vegan": ("Vegan", ["evet"]),
    "mat": ("Bitiş", ["mat"]),
    "pamuklu": ("Kumaş", ["pamuk"]),
    "keten": ("Kumaş", ["keten"]),
    "yün": ("Kumaş", ["yun"]),
}


def _spec(c: Candidate, key: str) -> str | None:
    value = c.specs.get(key)
    return _norm(value) if isinstance(value, str) and value.strip() else None


def _first_number(text: str) -> float | None:
    m = re.search(r"\d+(?:[.,]\d+)?", text)
    return float(m.group(0).replace(",", ".")) if m else None


def _size_ok(c: Candidate, kind: str, value: str) -> bool:
    """beden: M / numara: 42 → ürünün beden/numara listesinde var mı? Liste yoksa doğrulanamaz (True)."""
    raw = _spec(c, "Bedenler" if kind == "beden" else "Numaralar")
    if raw is None:
        return True
    want = value.lower()
    rng = re.search(r"(\d{2})\s*[-–]\s*(\d{2})", raw)
    if rng and want.isdigit():
        return int(rng.group(1)) <= int(want) <= int(rng.group(2))
    tokens = {t for t in re.split(r"[,/;\s]+", raw) if t}
    return want in tokens


def _check(c: Candidate, item: str) -> bool | None:
    """True/False = doğrulandı; None = bu istek için kural yok (elenmez)."""
    key = tr_lower(item).strip()
    if key == "gürültü engelleme":
        # Pasif yalıtım "gürültü engelleme" sayılmaz; yalnızca "Aktif".
        return "aktif" in _norm(c.specs.get("Gürültü engelleme", ""))
    if key in _SKIN_TYPES:
        raw = _spec(c, "Cilt tipi")
        if raw is None:
            return None
        return any(w in raw for w in _SKIN_TYPES[key] + _ALL_SKIN)
    if key in ("spf", "spf 50"):
        raw = _spec(c, "SPF")
        if raw is None:
            return None
        value = _first_number(raw)
        return value is not None and value >= (50 if key == "spf 50" else 1)
    if key == "parfümsüz":
        raw = _spec(c, "Parfüm")
        return None if raw is None else ("parfumsuz" in raw or "yok" in raw)
    if key == "uzun süre kalıcı":
        raw = _spec(c, "Kalıcılık")
        value = _first_number(raw) if raw else None
        return None if value is None else value >= 12
    if key == "su geçirmez":
        raw = _spec(c, "Su geçirmezlik") or _spec(c, "Suya dayanıklı")
        return None if raw is None else bool(re.search(r"\b(var|evet|gore-?tex)\b", raw))
    if key == "deri":
        raw = _spec(c, "Üst malzeme")
        if raw is None:
            return None
        return "deri" in raw and not any(w in raw for w in ("suni", "sentetik", "pu deri"))
    if key in _SPEC_CONTAINS:
        spec_key, words = _SPEC_CONTAINS[key]
        raw = _spec(c, spec_key)
        return None if raw is None else any(w in raw for w in words)
    m = re.fullmatch(r"(beden|numara):\s*(\S+)", key)
    if m:
        return _size_ok(c, m.group(1), m.group(2))
    return None


def passes_must_have(c: Candidate, must_have: list[str]) -> bool:
    if not must_have:
        return True
    haystack = _norm(" ".join([c.model_name, c.summary or "", *(f"{k} {v}" for k, v in c.specs.items())]))
    for item in must_have:
        checked = _check(c, item)
        if checked is not None:
            if not checked:
                return False
            continue
        patterns = MUST_HAVE_PATTERNS.get(tr_lower(item).strip())
        if patterns is None:
            continue
        if not any(_norm(p) in haystack for p in patterns):
            return False
    return True


def _rank_key(s: Scored, with_reference: bool) -> tuple:
    if with_reference and s.similarity is not None:
        combined = REF_SIMILARITY_WEIGHT * s.similarity * 100 + (1 - REF_SIMILARITY_WEIGHT) * s.fp
        return (-combined, s.candidate.offer.price)
    return (-s.fp, s.candidate.offer.price)


def _product_out(c: Candidate) -> ProductOut:
    return ProductOut(
        id=c.id,
        category_id=c.category_id,
        brand=c.brand,
        model_name=c.model_name,
        variant=c.variant,
        image_url=c.image_url,
        is_demo=c.is_demo,
    )


def _offer_out(c: Candidate) -> OfferOut:
    o = c.offer
    return OfferOut(
        store_name=o.store_name,
        price=o.price,
        currency=o.currency,
        url=o.url,
        checked_at=o.checked_at,
        is_stale=o.is_stale,
        source=o.source,
        is_demo=o.is_demo,
    )


class RecommendService:
    def __init__(
        self,
        analyzer: AnalyzeService,
        catalog: RecommendCatalog,
        explainer: LlmExplainer,
        clock=time.monotonic,
    ):
        self._analyzer = analyzer
        self._catalog = catalog
        self._explainer = explainer
        self._clock = clock

    async def recommend(self, req: RecommendRequest) -> RecommendResponse:
        started = self._clock()
        reply = None
        if req.text is not None:
            analysis = await self._analyzer.analyze(AnalyzeRequest(text=req.text, context=req.context))
            parsed, chips, clarification, reply = (
                analysis.parsed,
                analysis.chips,
                analysis.clarification,
                analysis.reply,
            )
        else:
            parsed = req.parsed  # type: ignore[assignment]
            chips = build_chips(parsed)
            # Kullanıcı ölçütleri kendisi düzelttiyse (ör. bütçeyi boş bıraktıysa = sınır yok)
            # yalnızca kategori eksikliği sorulur; diğer sorularla kullanıcıyı tekrar durdurmayız.
            clarification = build_clarification(parsed)
            if clarification is not None and clarification.field != "category":
                clarification = None

        empty = RecommendResponse(
            parsed=parsed,
            chips=chips,
            clarification=clarification,
            reply=reply,
            reference=None,
            recommendations=[],
            source="rules",
            fallback_used=False,
            generated_at=datetime.now(UTC).isoformat(timespec="seconds"),
        )
        # Önce netleştirme: kategori ya da referans ürün yoksa öneri yapılmaz (tahmin yok).
        if reply is not None or (parsed.category is None and parsed.reference_product is None):
            return empty
        if clarification is not None:
            return empty  # aynı anda tek soru: önce cevap, sonra öneri

        ref_id = parsed.reference_product.product_id if parsed.reference_product else None
        try:
            ref_cand, candidates = await self._catalog.candidates(
                parsed.category, parsed.budget_min, parsed.budget_max, ref_id
            )
        except CatalogUnavailable as exc:
            raise ApiError(
                503, "SERVIS_MESGUL", "Ürün listesine şu an ulaşamıyorum. Biraz sonra tekrar dene."
            ) from exc

        category = parsed.category or (ref_cand.category_id if ref_cand else None)
        weights = feature_weights(category, parsed.purposes, parsed.exclude, parsed.must_have)

        if ref_cand is not None:
            # "Daha ucuz alternatif": referanstan pahalı (ya da eşit) ürünler listelenmez.
            candidates = [c for c in candidates if c.offer.price < ref_cand.offer.price]
        candidates = [c for c in candidates if passes_must_have(c, parsed.must_have)]

        scored = score_candidates(candidates, weights)
        ref_scored: Scored | None = None
        if ref_cand is not None:
            # Referansın kendi puanı yalnızca benzerlik için gerekir.
            ref_scored = score_candidates([ref_cand], weights)[0]
            for s in scored:
                s.similarity = similarity(ref_scored, s)
            scored = [s for s in scored if (s.similarity or 0) >= REF_MIN_SIMILARITY]

        scored.sort(key=lambda s: _rank_key(s, ref_scored is not None))
        top = scored[: req.limit]

        reasons = [
            build_reason(s, weights, rank=i + 1, budget_max=parsed.budget_max, reference=ref_scored)
            for i, s in enumerate(top)
        ]
        remaining = TOTAL_BUDGET_SECONDS - (self._clock() - started)
        llm_text = await self._explainer.explain(reasons, min(LLM_EXPLAIN_MAX_SECONDS, remaining - 0.5))
        all_labels = [s.candidate.label for s in scored]

        recommendations: list[Recommendation] = []
        used_template = False
        for i, (s, r) in enumerate(zip(top, reasons)):
            summary = (llm_text or {}).get(r.product_id)
            if summary is None or not summary_is_grounded(summary, r, all_labels):
                if summary is not None:
                    log.info("LLM gerekçesi doğrulanamadı → şablon (ürün %s)", r.product_id)
                summary = template_summary(r)
                used_template = True
            recommendations.append(
                Recommendation(
                    rank=i + 1,
                    is_best=i == 0,
                    product=_product_out(s.candidate),
                    best_offer=_offer_out(s.candidate),
                    scores=Scores(
                        fp=s.fp,
                        fp_partial=s.partial,
                        suitability=round(s.suitability) if s.suitability is not None else None,
                        efficiency=round(s.efficiency),
                        similarity=s.similarity,
                    ),
                    savings=(
                        Savings(amount=r.savings, currency="TRY", vs_product_id=ref_scored.candidate.id)
                        if r.savings is not None and ref_scored is not None
                        else None
                    ),
                    reason=Reason(
                        summary=summary,
                        highlights=r.highlights,
                        weaknesses=r.weaknesses,
                        budget_fit=(
                            BudgetFit(remaining=r.budget_remaining)
                            if r.budget_remaining is not None
                            else None
                        ),
                        missing=r.missing,
                    ),
                )
            )

        cheapest = None
        if not recommendations and parsed.budget_max is not None and category and ref_cand is None:
            cheapest = await self._cheapest(category)

        reference = None
        if ref_cand is not None:
            reference = ReferenceInfo(
                product_id=ref_cand.id,
                label=ref_cand.label,
                best_offer=Money(price=ref_cand.offer.price, currency=ref_cand.offer.currency),
            )
        llm_used = bool(llm_text) and not used_template
        return empty.model_copy(
            update={
                "parsed": parsed,
                "reference": reference,
                "recommendations": recommendations,
                "cheapest_in_category": cheapest,
                "source": "llm" if llm_used else "rules",
                # LLM açıkken bir cümle şablonla yazıldıysa mobil "Hızlı sonuç" notu gösterir.
                "fallback_used": self._explainer.enabled and used_template,
            }
        )

    async def _cheapest(self, category: str) -> Money | None:
        try:
            _, all_items = await self._catalog.candidates(category, None, None, None)
        except CatalogUnavailable:
            return None
        if not all_items:
            return None
        c = min(all_items, key=lambda x: x.offer.price)
        return Money(price=c.offer.price, currency=c.offer.currency)

