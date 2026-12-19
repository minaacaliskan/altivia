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
    (r"snapdragon 8 gen 3|snapdragon 8 elite|a18|a17", 95),
    (r"snapdragon 8|dimensity 9\d{3}|a16", 90),
    (r"a15|tensor", 85),
    (r"dimensity 8\d{3}", 78),
    (r"snapdragon 7 gen 3", 70),
    (r"snapdragon 7", 65),
    (r"dimensity 7\d{3}", 62),
    (r"snapdragon 6", 52),
    (r"dimensity 6\d{3}|helio g9\d", 38),
    (r"unisoc|helio", 18),
    # laptop
    (r"core ultra 9|core i9|ryzen 9|apple m\d (pro|max)", 95),
    (r"apple m\d|\bm[1-4]\b", 88),
    (r"core ultra 7", 86),
    (r"ryzen 7|core i7", 80),
    (r"core ultra 5", 70),
    (r"ryzen 5", 62),
    (r"core i5", 60),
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
            kg = _first(raw)
            return None if kg is None else 100 - _linear(kg, 1.0, 2.6)  # hafif = iyi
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
