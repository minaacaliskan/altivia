"""Ürün özelliklerini (specs metni) 0–100 arası puanlara çevirir.

Neden: Katalogdaki özellikler metindir ("16 GB", "Ryzen 7", "1,3 kg"). Karşılaştırma yapabilmek için
her özelliği aynı ölçeğe (0 = zayıf, 100 = çok iyi) getiriyoruz. Her kural burada açıkça yazılıdır;
LLM puan üretmez.

Kural: Bir özellik okunamıyorsa ya da katalogda yoksa puanı `None` olur (tahmin edilmez).
"""

import math
import re
from dataclasses import dataclass

from app.analyze.text import fold, tr_lower

# Özellik anahtarı → katalogdaki Türkçe özellik adı (kategoriye göre).
# Anahtarlar app/analyze/weights.py ile aynıdır (amaç → ağırlık eşlemesi oradan gelir).
SPEC_KEYS: dict[str, dict[str, str]] = {
    "laptop": {
        "cpu": "İşlemci",
        "ram": "RAM",
        "gpu": "Ekran kartı",
        "storage": "Depolama",
        "battery": "Pil",
        "weight": "Ağırlık",
        "screen": "Ekran",
    },
    "telefon": {
        "cpu": "İşlemci",
        "ram": "RAM",
        "storage": "Depolama",
        "camera": "Kamera",
        "battery": "Pil",
        "screen": "Ekran",
    },
    "kulaklik": {"battery": "Pil ömrü", "anc": "Gürültü engelleme"},
    "televizyon": {
        "screen_size": "Ekran boyutu",
        "panel": "Panel",
        "refresh_rate": "Yenileme hızı",
    },
    # Küçük ev aletlerinde türler (süpürge, blender...) birbirinden çok farklı; "1700 W" ile "4000 Pa"
    # karşılaştırılamaz. Bu yüzden özellik puanı üretmiyoruz → puan "kısmi veri" olarak işaretlenir.
    "ev-aleti": {},
    # ---- Faz 8: güzellik ve moda
    "makyaj": {
        "longevity": "Kalıcılık",
        "shade_range": "Ton sayısı",
        "water_resistance": "Suya dayanıklı",
    },
    "cilt-bakimi": {
        "actives": "Etken madde",
        "volume": "Hacim",
        "spf": "SPF",
        "derm_tested": "Dermatolojik test",
        "fragrance_free": "Parfüm",
    },
    "giyim": {
        "fabric": "Kumaş",
        "fabric_weight": "Gramaj",
        "easy_care": "Yıkama",
        "size_range": "Bedenler",
    },
    "ayakkabi": {
        "upper": "Üst malzeme",
        "sole": "Taban",
        "cushioning": "Yastıklama",
        "water_resistance": "Su geçirmezlik",
        "weight": "Ağırlık",
        "size_range": "Numaralar",
    },
}

# Kullanıcıya gösterilen özellik adları ("Neden bu ürün?" ve dezavantaj metinleri).
FEATURE_LABELS: dict[str, str] = {
    "cpu": "İşlemci",
    "ram": "RAM",
    "gpu": "Ekran kartı",
    "storage": "Depolama",
    "battery": "Pil",
    "weight": "Ağırlık",
    "screen": "Ekran",
    "camera": "Kamera",
    "anc": "Gürültü engelleme",
    "sound": "Ses",
    "comfort": "Konfor",
    "mic": "Mikrofon",
    "water_resistance": "Suya dayanıklılık",
    "screen_size": "Ekran boyutu",
    "panel": "Panel",
    "refresh_rate": "Yenileme hızı",
    "smart_features": "Akıllı özellikler",
    "power": "Güç",
    "capacity": "Kapasite",
    "ease_of_use": "Kullanım kolaylığı",
    "noise": "Sessizlik",
    "energy": "Enerji verimliliği",
    "longevity": "Kalıcılık",
    "shade_range": "Ton seçeneği",
    "spf": "Güneş koruması",
    "actives": "Etken maddeler",
    "volume": "Miktar",
    "derm_tested": "Dermatolojik test",
    "fragrance_free": "Parfümsüzlük",
    "fabric": "Kumaş",
    "fabric_weight": "Kumaş kalınlığı",
    "easy_care": "Kolay bakım",
    "size_range": "Beden seçeneği",
    "upper": "Üst malzeme",
    "sole": "Taban",
    "cushioning": "Yastıklama",
}

_NUMBER = re.compile(r"\d+(?:[.,]\d+)?")


def _numbers(text: str) -> list[float]:
    return [float(n.replace(",", ".")) for n in _NUMBER.findall(text)]


def _first(text: str) -> float | None:
    nums = _numbers(text)
    return nums[0] if nums else None


def _clamp(x: float) -> float:
    return max(0.0, min(100.0, x))


def _linear(x: float, lo: float, hi: float) -> float:
    """lo → 0, hi → 100 (arası doğrusal)."""
    return _clamp((x - lo) / (hi - lo) * 100)


def _log(x: float, lo: float, hi: float) -> float:
    """Kapasite gibi değerler için: 8→16 GB farkı, 16→32 GB farkıyla aynı değerde sayılır."""
    if x <= 0:
        return 0.0
    return _clamp((math.log2(x) - math.log2(lo)) / (math.log2(hi) - math.log2(lo)) * 100)


def _norm(text: str) -> str:
    return fold(tr_lower(text))


# İşlemci kademeleri: üstten alta ilk eşleşen kullanılır (özelden genele sıralı).
_CPU_TIERS: list[tuple[str, int]] = [
    # telefon
    (r"snapdragon 8 gen 3|snapdragon 8 elite|\ba1[789]\b", 95),
    (r"snapdragon 8|dimensity 9\d{3}|a16", 90),
    (r"a15|tensor", 85),
    (r"exynos 2[45]\d\d", 88),
    (r"dimensity 8\d{3}", 78),
    (r"snapdragon 7 gen 3", 70),
    (r"snapdragon 7", 65),
    (r"exynos 16\d\d", 65),
    (r"dimensity 7\d{3}", 62),
    (r"exynos 1[45]\d\d", 55),
    (r"snapdragon 6", 52),
    (r"dimensity 6\d{3}|helio g9\d|helio g[12]\d\d|exynos 13\d\d", 38),
    (r"unisoc|helio", 18),
    # laptop
    (r"core ultra 9|core i9|ryzen 9|apple m\d (pro|max)", 95),
    (r"apple m\d|\bm[1-4]\b", 88),
    (r"core ultra 7", 86),
    (r"ryzen (ai )?7|core i7", 80),
    (r"core ultra 5", 70),
    (r"ryzen (ai )?5", 62),
    (r"core i5|core 5\b", 60),
    (r"core i3|ryzen 3", 38),
    (r"intel n\d+|\bn\d{3}\b|celeron|pentium", 20),
]


def score_cpu(raw: str) -> float | None:
    text = _norm(raw)
    for pattern, score in _CPU_TIERS:
        if re.search(pattern, text):
            return float(score)
    return None


def score_gpu(raw: str) -> float | None:
    text = _norm(raw)
    m = re.search(r"rtx\s*(\d{2})(\d)0", text)
    if m:
        series, tier = int(m.group(1)), int(m.group(2))
        base = {5: 65, 6: 75, 7: 85, 8: 95, 9: 95}.get(tier, 55)
        return float(base if series >= 40 else base - 15)
    if "gtx" in text or re.search(r"\brx\s*\d", text):
        return 45.0
    if any(w in text for w in ("dahili", "tumlesik", "iris", "radeon", "uhd", "integrated")):
        return 20.0
    return None


def _gb(raw: str) -> float | None:
    value = _first(raw)
    if value is None:
        return None
    return value * 1024 if re.search(r"\btb\b", _norm(raw)) else value


def score_screen(raw: str, category: str) -> float | None:
    text = _norm(raw)
    if category == "telefon":
        if "ltpo" in text:
            return 90.0
        if "amoled" in text or "oled" in text:
            return 75.0
        if "lcd" in text or "ips" in text:
            return 40.0
        return None
    # laptop: boyut kalite değildir; panel ve yenileme hızı belirleyicidir.
    if _first(raw) is None:
        return None
    score = 55.0
    if "oled" in text:
        score += 30
    hz = re.search(r"(\d{2,3})\s*hz", text)
    if hz and int(hz.group(1)) >= 120:
        score += 15
    return _clamp(score)


def score_camera(raw: str) -> float | None:
    nums = [n for n in _numbers(raw)]
    if not nums:
        return None
    text = _norm(raw)
    score = _log(max(nums), 8, 200) * 0.75
    if "ois" in text:
        score += 15
    if "+" in raw:  # ikinci arka kamera (ultra geniş / tele)
        score += 10
    return _clamp(score)


def score_anc(raw: str) -> float | None:
    text = _norm(raw)
    if "aktif" in text:
        return 100.0
    if "pasif" in text:
        return 35.0
    if "yok" in text:
        return 0.0
    return None


def score_panel(raw: str, resolution: str | None) -> float | None:
    text = _norm(raw)
    if "oled" in text and "qled" not in text:
        score = 95.0
    elif "qled" in text or "mini led" in text:
        score = 75.0
    elif "led" in text or "lcd" in text:
        score = 50.0
    else:
        return None
    res = _norm(resolution or "")
    if re.search(r"\bhd\b", res) and "4k" not in res and "full" not in res:
        score -= 25
    return _clamp(score)


def score_refresh(raw: str) -> float | None:
    hz = _first(raw)
    if hz is None:
        return None
    if hz >= 144:
        return 100.0
    if hz >= 100:
        return 85.0
    return 40.0


# ------------------------------------------------------------------ Faz 8: güzellik ve moda
def _yes_no(raw: str) -> float | None:
    """Evet/Var → 100, Hayır/Yok → 0, anlaşılmazsa None."""
    text = _norm(raw)
    if re.search(r"\b(evet|var|su gecirmez|gore-?tex)\b", text):
        return 100.0
    if re.search(r"\b(hayir|yok)\b", text):
        return 0.0
    return None


def score_spf(raw: str) -> float | None:
    text = _norm(raw)
    if re.search(r"\b(yok|hayir)\b", text):
        return 0.0
    value = _first(raw)
    return None if value is None else _linear(value, 0, 50)


# Bilinen etken maddeler (cilt bakımında): sayısı arttıkça ürün daha "dolu" sayılır. Tek başına kalite değildir;
# ağırlığı cilt tipine göre değişir (weights.MUST_HAVE_MULTIPLIERS).
_ACTIVES = (
    "hyaluronik", "niasinamid", "retinol", "c vitamini", "seramid", "salisilik", "glikolik", "aha", "bha",
    "peptit", "panthenol", "pantenol", "centella", "cinko", "e vitamini", "squalane", "skualan",
)  # fmt: skip


def score_actives(raw: str) -> float | None:
    text = _norm(raw)
    if re.search(r"\b(yok|belirtilmemis)\b", text):
        return 0.0
    count = sum(1 for a in _ACTIVES if re.search(rf"\b{a}", text))
    return {0: 20.0, 1: 60.0, 2: 80.0}.get(count, 100.0)


def score_fragrance_free(raw: str) -> float | None:
    text = _norm(raw)
    if "parfumsuz" in text or re.search(r"\b(yok|kokusuz)\b", text):
        return 100.0
    if "parfum" in text or "kokulu" in text:
        return 30.0
    return None


_NATURAL_FIBERS = {"pamuk": 1.0, "keten": 1.0, "yun": 1.0, "ipek": 1.0, "kasmir": 1.0, "modal": 0.7, "viskon": 0.6}
_SYNTHETIC_FIBERS = ("polyester", "naylon", "nylon", "akrilik", "elastan", "likra", "poliamid")


def score_fabric(raw: str) -> float | None:
    """Doğal lif oranı (0–100): "%60 pamuk %40 polyester" → 60. Oran yazmıyorsa tek lif adına bakılır."""
    text = _norm(raw)
    parts = re.findall(r"%\s*(\d{1,3})\s*([a-z]+)", text)
    if parts:
        total = sum(int(p) for p, _ in parts)
        if total <= 0:
            return None
        natural = sum(int(p) * _NATURAL_FIBERS.get(name, 0.0) for p, name in parts)
        return _clamp(natural / total * 100)
    for name, factor in _NATURAL_FIBERS.items():
        if name in text:
            return 100.0 * factor
    if any(s in text for s in _SYNTHETIC_FIBERS):
        return 15.0
    return None


def score_easy_care(raw: str) -> float | None:
    text = _norm(raw)
    if "kuru temizleme" in text:
        return 15.0
    if "elde" in text:
        return 50.0
    if "makine" in text:
        return 100.0
    return None


def _size_count(raw: str) -> int | None:
    """"S, M, L, XL" → 4; "36-45" → 10; "38, 39, 40" → 3."""
    text = _norm(raw)
    rng = re.search(r"(\d{2})\s*[-–]\s*(\d{2})", text)
    if rng:
        lo, hi = int(rng.group(1)), int(rng.group(2))
        return hi - lo + 1 if hi >= lo else None
    tokens = [t for t in re.split(r"[,/;\s]+", text) if t]
    return len(tokens) or None


def score_size_range(raw: str) -> float | None:
    count = _size_count(raw)
    return None if count is None else _linear(count, 1, 8)


def score_upper(raw: str) -> float | None:
    text = _norm(raw)
    if "suni" in text or "sentetik" in text or "pu deri" in text:
        return 40.0
    if "deri" in text:
        return 90.0
    if "suet" in text or "nubuk" in text:
        return 80.0
    if any(w in text for w in ("tekstil", "file", "mesh", "orgu", "kanvas", "kumas")):
        return 70.0
    return None


def score_sole(raw: str) -> float | None:
    text = _norm(raw)
    if "kaucuk" in text or "vibram" in text:
        return 85.0
    if "eva" in text:
        return 70.0
    if "poliuretan" in text or re.search(r"\bpu\b", text):
        return 65.0
    if "termo" in text or "pvc" in text:
        return 45.0
    return None


def score_cushioning(raw: str) -> float | None:
    text = _norm(raw)
    if re.search(r"\byok\b", text):
        return 10.0
    if any(w in text for w in ("jel", "air", "boost", "kopuk", "ileri", "gelismis")):
        return 90.0
    if re.search(r"\b(var|standart|evet)\b", text):
        return 60.0
    return None


def score_feature(feature: str, category: str, specs: dict[str, str]) -> float | None:
    """Tek bir özelliğin 0–100 puanı; okunamazsa None."""
    key = SPEC_KEYS.get(category, {}).get(feature)
    if key is None:
        return None
    raw = specs.get(key)
    if not isinstance(raw, str) or not raw.strip():
        return None
    match feature:
        case "cpu":
            return score_cpu(raw)
        case "gpu":
            return score_gpu(raw)
        case "ram":
            gb = _gb(raw)
            if gb is None:
                return None
            return _log(gb, 4, 32) if category == "laptop" else _log(gb, 3, 16)
        case "storage":
            gb = _gb(raw)
            if gb is None:
                return None
            return _log(gb, 128, 2048) if category == "laptop" else _log(gb, 32, 1024)
        case "battery":
            value = _first(raw)
            if value is None:
                return None
            if category == "telefon":
                return _linear(value, 3000, 6000)  # mAh
            if category == "kulaklik":
                return _linear(value, 4, 40)  # saat (tek şarj)
            return _linear(value, 4, 14)  # laptop, saat
        case "weight":
            value = _first(raw)
            if value is None:
                return None
            if category == "ayakkabi":
                return 100 - _linear(value, 200, 700)  # tek ayakkabı, gram; hafif = iyi
            return 100 - _linear(value, 1.0, 2.6)  # laptop, kg; hafif = iyi
        case "screen":
            return score_screen(raw, category)
        case "camera":
            return score_camera(raw)
        case "anc":
            return score_anc(raw)
        case "screen_size":
            inch = _first(raw)
            return None if inch is None else _linear(inch, 32, 75)
        case "panel":
            return score_panel(raw, specs.get("Çözünürlük"))
        case "refresh_rate":
            return score_refresh(raw)
        case "longevity":
            hours = _first(raw)
            return None if hours is None else _linear(hours, 4, 24)
        case "shade_range":
            count = _first(raw)
            return None if count is None else _log(count, 2, 40)
        case "water_resistance" | "derm_tested":
            return _yes_no(raw)
        case "spf":
            return score_spf(raw)
        case "actives":
            return score_actives(raw)
        case "volume":
            ml = _first(raw)
            return None if ml is None else _log(ml, 15, 200)
        case "fragrance_free":
            return score_fragrance_free(raw)
        case "fabric":
            return score_fabric(raw)
        case "fabric_weight":
            gsm = _first(raw)
            return None if gsm is None else _linear(gsm, 120, 320)
        case "easy_care":
            return score_easy_care(raw)
        case "size_range":
            return score_size_range(raw)
        case "upper":
            return score_upper(raw)
        case "sole":
            return score_sole(raw)
        case "cushioning":
            return score_cushioning(raw)
    return None


@dataclass(frozen=True)
class FeatureValue:
    feature: str
    label: str
    raw: str | None  # katalogdaki metin (gerekçede aynen kullanılır)
    score: float | None  # 0–100; None = bilgi yok


def feature_values(category: str, specs: dict[str, str], features: list[str]) -> list[FeatureValue]:
    keys = SPEC_KEYS.get(category, {})
    out = []
    for f in features:
        raw = specs.get(keys[f]) if f in keys else None
        out.append(
            FeatureValue(
                feature=f,
                label=FEATURE_LABELS.get(f, f),
                raw=raw if isinstance(raw, str) else None,
                score=score_feature(f, category, specs),
            )
        )
    return out
