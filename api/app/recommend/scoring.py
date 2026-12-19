"""Açıklanabilir puanlar: uygunluk, fiyat verimliliği, F/P ve referans ürüne benzerlik.

Formüller (docs/analiz/07-oneri-puani.md içinde örnekleriyle anlatılır):

  Uygunluk (U)          = Σ (ağırlık × özellik puanı) / Σ ağırlık         (0–100)
                          · yalnızca katalogda alanı olan özellikler (features.SPEC_KEYS)
                          · ağırlıklar kullanıcının amacından gelir (Faz 6, weights.py)
                          · ağırlığı 0 olan özellik hesaba katılmaz ("oyun yok" → ekran kartı)
                          · bilgisi olmayan özellik 50 (nötr) sayılır ve puan "kısmi veri" olur
  Fiyat verimliliği (E) = 100 × (U / fiyat) / adaylar içindeki en yüksek (U / fiyat)
                          · "Lira başına uygunluk"; en verimli aday 100 alır
  F/P                   = 0,75 × U + 0,25 × E   (yuvarlanır, 0–100)
                          · uygunluk ağırlıklı: "sadece daha ucuzunu değil, daha mantıklısını bul"

  Benzerlik (S, 0–1)    = 0,8 × özellik yakınlığı + 0,2 × fiyat yakınlığı
                          · vektör benzerliği (embedding) varsa: 0,5 × vektör + 0,5 × yukarıdaki
                          · yalnızca aynı kategorideki ürünler karşılaştırılır (ad benzerliği tek başına yetmez)

Neden 50 (nötr)? Eksik bilgiyi 0 saymak ürünü haksız yere cezalandırır, hesaptan çıkarmak ise
"bilgisi az olan ürün daha iyi görünür" hatasına yol açar. Nötr değer kullanıp puanı açıkça
"kısmi veri" diye işaretliyoruz; kullanıcıya hangi bilginin eksik olduğu da gösterilir.
"""

from dataclasses import dataclass, field

from app.analyze.weights import BASE_WEIGHTS, CATEGORY_FEATURES
from app.recommend.features import SPEC_KEYS, FeatureValue, feature_values

NEUTRAL_SCORE = 50.0
FP_SUITABILITY_WEIGHT = 0.75
FP_EFFICIENCY_WEIGHT = 0.25
SIM_FEATURE_WEIGHT = 0.8
SIM_PRICE_WEIGHT = 0.2
SIM_VECTOR_WEIGHT = 0.5


@dataclass
class Offer:
    store_name: str
    price: float
    currency: str
    url: str
    checked_at: str
    is_stale: bool
    source: str
    is_demo: bool


@dataclass
class Candidate:
    """Katalogdan gelen bir ürün + en düşük güncel fiyatı (tek sorguda gelir)."""

    id: str
    category_id: str
    brand: str
    model_name: str
    variant: str | None
    summary: str | None
    image_url: str | None
    is_demo: bool
    specs: dict[str, str]
    offer: Offer
    vector_similarity: float | None = None  # embedding varsa veritabanı hesaplar

    @property
    def label(self) -> str:
        # Demo katalogda model adı markayı zaten içeriyor ("Lumen Air 14"); tekrar yazmıyoruz.
        name = self.model_name
        if not name.casefold().startswith(self.brand.casefold()):
            name = f"{self.brand} {name}"
        return f"{name} {self.variant}" if self.variant else name


@dataclass
class Scored:
    candidate: Candidate
    features: list[FeatureValue]
    suitability: float | None
    partial: bool
    missing: list[str] = field(default_factory=list)  # bilgisi olmayan (ağırlığı > 0) özellik adları
    efficiency: float = 0.0
    fp: int = 0
    similarity: float | None = None


def suitability(
    category: str, specs: dict[str, str], weights: dict[str, float]
) -> tuple[float | None, bool, list[str], list[FeatureValue]]:
    """(uygunluk, kısmi mi, eksik özellik adları, özellik değerleri)."""
    # Yalnızca katalogda karşılığı olan özellikler hesaba girer. Hiçbir üründe verisi olmayan özellik
    # (ör. kulaklıkta "konfor") herkese aynı nötr puanı verir ve farkı yalnızca bulanıklaştırır.
    measurable = SPEC_KEYS.get(category, {})
    features = [f for f in CATEGORY_FEATURES.get(category, []) if f in measurable]
    values = feature_values(category, specs, features)
    if not weights:
        # Kategori biliniyor ama ağırlık yoksa (amaç yok) başlangıç ağırlıkları (çoğu 1, bkz. BASE_WEIGHTS).
        base = BASE_WEIGHTS.get(category, {})
        weights = {f: base.get(f, 1.0) for f in features}
    total_w = 0.0
    total = 0.0
    missing: list[str] = []
    for v in values:
        w = weights.get(v.feature, 0.0)
        if w <= 0:
            continue
        total_w += w
        if v.score is None:
            missing.append(v.label)
            total += w * NEUTRAL_SCORE
        else:
            total += w * v.score
    if total_w <= 0 or len(missing) == sum(1 for v in values if weights.get(v.feature, 0) > 0):
        # Hiçbir özellik okunamadı → uygunluk hesaplanamaz (tahmin yok).
        return None, True, missing, values
    return total / total_w, bool(missing), missing, values


def score_candidates(candidates: list[Candidate], weights: dict[str, float]) -> list[Scored]:
    scored: list[Scored] = []
    for c in candidates:
        u, partial, missing, values = suitability(c.category_id, c.specs, weights)
        scored.append(Scored(c, values, u, partial, missing))
    if not scored:
        return scored

    with_u = [s for s in scored if s.suitability is not None]
    best_ratio = max((s.suitability / s.candidate.offer.price for s in with_u), default=0.0)
    cheapest = min(s.candidate.offer.price for s in scored)
    for s in scored:
        price = s.candidate.offer.price
        if s.suitability is not None and best_ratio > 0:
            s.efficiency = 100 * (s.suitability / price) / best_ratio
            s.fp = round(
                FP_SUITABILITY_WEIGHT * s.suitability + FP_EFFICIENCY_WEIGHT * s.efficiency
            )
        else:
            # Özellik puanı yoksa F/P yalnızca fiyattan gelir ve "kısmi veri" olarak işaretlenir.
            s.efficiency = 100 * cheapest / price
            s.fp = round(s.efficiency)
            s.partial = True
        s.fp = max(0, min(100, s.fp))
    return scored


def similarity(ref: Scored, other: Scored) -> float:
    """Referans ürüne benzerlik (0–1): özellikler + fiyat (+ varsa vektör). Aynı kategori şart."""
    if ref.candidate.category_id != other.candidate.category_id:
        return 0.0
    diffs = [
        abs(a.score - b.score) / 100
        for a, b in zip(ref.features, other.features)
        if a.score is not None and b.score is not None
    ]
    feature_sim = 1 - sum(diffs) / len(diffs) if diffs else 0.5
    ref_price = ref.candidate.offer.price
    price_sim = max(0.0, 1 - abs(ref_price - other.candidate.offer.price) / ref_price)
    sim = SIM_FEATURE_WEIGHT * feature_sim + SIM_PRICE_WEIGHT * price_sim
    vec = other.candidate.vector_similarity
    if vec is not None:
        sim = SIM_VECTOR_WEIGHT * max(0.0, min(1.0, vec)) + (1 - SIM_VECTOR_WEIGHT) * sim
    return round(max(0.0, min(1.0, sim)), 2)


def catalog_scores(candidates: list[Candidate]) -> dict[str, tuple[float | None, bool]]:
    """Katalog/arama için genel F/P puanı (0–10, tek ondalık) ve "kısmi veri" işareti.

    Kullanıcı amacı bilinmediği için tüm ölçülebilir özellikler eşit ağırlıktadır (öneri ekranındaki
    kişiye özel puandan farklıdır). Aynı kategori içinde hesaplanır; farklı kategoriler karşılaştırılmaz.
    - Özellik puanı hiç yoksa (ör. küçük ev aletleri) F/P verilmez (None): farklı türdeki ürünleri
      (süpürge / kahve makinesi) yalnızca fiyatla kıyaslamak yanıltıcı olur.
    - Kategorinin özelliklerinin yarısından azı katalogda ölçülebiliyorsa puan "kısmi" sayılır
      (ör. kulaklıkta yalnızca pil ve gürültü engelleme var; ses kalitesi yok).
    """
    out: dict[str, tuple[float | None, bool]] = {}
    by_category: dict[str, list[Candidate]] = {}
    for c in candidates:
        by_category.setdefault(c.category_id, []).append(c)
    for category, items in by_category.items():
        all_features = CATEGORY_FEATURES.get(category, [])
        measurable = [f for f in all_features if f in SPEC_KEYS.get(category, {})]
        thin = len(measurable) * 2 < len(all_features)
        base = BASE_WEIGHTS.get(category, {})
        weights = {f: base.get(f, 1.0) for f in measurable}
        for s in score_candidates(items, weights):
            if s.suitability is None:
                out[s.candidate.id] = (None, True)
            else:
                out[s.candidate.id] = (round(s.fp / 10, 1), s.partial or thin)
    return out
