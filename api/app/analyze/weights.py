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

# "X yok" denince hangi özelliğin ağırlığı sıfırlanır
EXCLUDE_ZEROES: dict[str, list[str]] = {
    "oyun": ["gpu"],
    "fotoğraf": ["camera"],
    "gürültü engelleme": ["anc"],
    "harici ekran kartı": ["gpu"],
}


def feature_weights(
    category: str | None, purposes: list[str], exclude: list[str]
) -> dict[str, float]:
    """Kategori bilinmiyorsa boş sözlük döner (tahmin yok)."""
    features = CATEGORY_FEATURES.get(category or "")
    if not features:
        return {}
    weights = {f: 1.0 for f in features}
    for purpose in purposes:
        for feature, factor in PURPOSE_MULTIPLIERS.get(tr_lower(purpose), {}).items():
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
