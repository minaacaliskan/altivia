"""Amaç → özellik ağırlığı eşlemesi (ör. "yazılım" → işlemci + RAM; "oyun yok" → ekran kartı 0).

Özellik anahtarları geçicidir; Faz 7'de kategorilerin `spec_schema` alanıyla birleştirilir.
Ağırlıklar toplamı 1 olacak şekilde normalize edilir (sıfır olanlar sıfır kalır).
"""

from app.analyze.text import tr_lower

CATEGORY_FEATURES: dict[str, list[str]] = {
    "laptop": ["cpu", "ram", "gpu", "storage", "battery", "weight", "screen"],
    "telefon": ["cpu", "ram", "storage", "camera", "battery", "screen"],
    "kulaklik": ["battery", "anc", "sound", "comfort", "mic", "water_resistance"],
    "televizyon": ["screen_size", "panel", "refresh_rate", "smart_features", "sound"],
    "ev-aleti": ["power", "capacity", "ease_of_use", "noise", "energy"],
    # Faz 8 – güzellik ve moda
    "makyaj": ["longevity", "shade_range", "water_resistance"],
    "cilt-bakimi": ["actives", "volume", "spf", "derm_tested", "fragrance_free"],
    "giyim": ["fabric", "fabric_weight", "easy_care", "size_range"],
    "ayakkabi": ["upper", "sole", "cushioning", "water_resistance", "weight", "size_range"],
}

# amaç → {özellik: çarpan}; kategoride olmayan özellik yok sayılır.
PURPOSE_MULTIPLIERS: dict[str, dict[str, float]] = {
    "yazılım": {"cpu": 2.0, "ram": 2.0, "storage": 1.2},
    "ders": {"battery": 1.5, "weight": 1.5, "mic": 1.3},
    "oyun": {"gpu": 3.0, "cpu": 1.5, "refresh_rate": 2.0, "screen": 1.3},
    "tasarım": {"gpu": 2.0, "screen": 2.0, "ram": 1.5, "storage": 1.5},
    "video": {"gpu": 2.0, "cpu": 1.5, "ram": 1.5, "storage": 1.5},
    "film": {"screen": 2.0, "panel": 2.0, "screen_size": 2.0, "sound": 1.5},
    "spor": {"battery": 1.5, "water_resistance": 2.0, "comfort": 2.0},
    "koşu": {"battery": 1.5, "water_resistance": 2.0, "comfort": 2.0},
    "toplantı": {"mic": 2.5, "anc": 1.5, "battery": 1.3},
    "iş": {"mic": 1.5, "battery": 1.3, "cpu": 1.2},
    "müzik": {"sound": 2.5, "anc": 1.3},
    "fotoğraf": {"camera": 3.0, "storage": 1.5},
    "seyahat": {"battery": 1.5, "weight": 1.5, "anc": 2.0},
    "basit": {"ease_of_use": 2.5, "battery": 1.2},
    "günlük": {},
}

# Başlangıç ağırlığı 1'den farklı olan özellikler. Cilt bakımında SPF her ürünün işi değildir (serum, tonik):
# az önemli başlar, "yaz", "günlük" ya da "SPF" isteğiyle artar.
BASE_WEIGHTS: dict[str, dict[str, float]] = {
    "cilt-bakimi": {"spf": 0.3},
}

# Aynı amaç farklı kategoride farklı şey ister ("koşu": kulaklıkta suya dayanıklılık, ayakkabıda yastıklama).
# Kategoriye özel çarpan varsa genel çarpanın yerine o kullanılır.
CATEGORY_PURPOSE_MULTIPLIERS: dict[str, dict[str, dict[str, float]]] = {
    "makyaj": {
        "özel gün": {"longevity": 2.5, "shade_range": 1.5},
        "spor": {"water_resistance": 3.0, "longevity": 2.0},
        "iş": {"longevity": 2.0},
        "yaz": {"water_resistance": 2.0},
    },
    "cilt-bakimi": {
        "yaz": {"spf": 3.0},
        "günlük": {"spf": 1.5},
        "spor": {"spf": 1.5},
        "kış": {"spf": 0.5},
    },
    "giyim": {
        "kış": {"fabric_weight": 2.5, "fabric": 1.5},
        "yaz": {"fabric": 2.0, "fabric_weight": 0.3},
        "spor": {"easy_care": 1.5, "fabric": 0.5},  # sporda sentetik kumaş ter atar; doğal lif şart değil
        "iş": {"fabric": 1.5, "easy_care": 1.5},
        "özel gün": {"fabric": 2.0},
        "günlük": {"easy_care": 1.5},
    },
    "ayakkabi": {
        "koşu": {"cushioning": 3.0, "weight": 2.0, "sole": 1.5, "water_resistance": 0.5},
        "spor": {"cushioning": 2.0, "weight": 1.5},
        "yürüyüş": {"sole": 2.5, "water_resistance": 2.0, "cushioning": 1.5},
        "kış": {"water_resistance": 3.0, "upper": 1.5},
        "iş": {"upper": 2.5, "weight": 0.5},
        "özel gün": {"upper": 2.5},
        "günlük": {"cushioning": 1.5},
    },
}

# Zorunlu özellik → ağırlık çarpanı (ör. "hassas cilt" → parfümsüzlük ve dermatolojik test daha önemli).
MUST_HAVE_MULTIPLIERS: dict[str, dict[str, float]] = {
    "hassas cilt": {"fragrance_free": 3.0, "derm_tested": 2.0},
    "akneye eğilimli": {"actives": 2.0, "derm_tested": 1.5},
    "yağlı cilt": {"actives": 1.5},
    "kuru cilt": {"actives": 1.5},
    "uzun süre kalıcı": {"longevity": 2.5},
    "su geçirmez": {"water_resistance": 2.0},
    "spf": {"spf": 4.0},
    "spf 50": {"spf": 5.0},
    "hafif": {"weight": 2.0},
}

# "X yok" denince hangi özelliğin ağırlığı sıfırlanır
EXCLUDE_ZEROES: dict[str, list[str]] = {
    "oyun": ["gpu"],
    "fotoğraf": ["camera"],
    "gürültü engelleme": ["anc"],
    "harici ekran kartı": ["gpu"],
}


def feature_weights(
    category: str | None,
    purposes: list[str],
    exclude: list[str],
    must_have: list[str] | tuple[str, ...] = (),
) -> dict[str, float]:
    """Kategori bilinmiyorsa boş sözlük döner (tahmin yok)."""
    features = CATEGORY_FEATURES.get(category or "")
    if not features:
        return {}
    base = BASE_WEIGHTS.get(category or "", {})
    weights = {f: base.get(f, 1.0) for f in features}
    special = CATEGORY_PURPOSE_MULTIPLIERS.get(category or "", {})
    for purpose in purposes:
        key = tr_lower(purpose)
        for feature, factor in special.get(key, PURPOSE_MULTIPLIERS.get(key, {})).items():
            if feature in weights:
                weights[feature] *= factor
    for item in must_have:
        for feature, factor in MUST_HAVE_MULTIPLIERS.get(tr_lower(item), {}).items():
            if feature in weights:
                weights[feature] *= factor
    for item in exclude:
        for feature in EXCLUDE_ZEROES.get(tr_lower(item), []):
            if feature in weights:
                weights[feature] = 0.0
    total = sum(weights.values())
    if total <= 0:
        return {}
    return {f: round(w / total, 3) for f, w in weights.items()}
