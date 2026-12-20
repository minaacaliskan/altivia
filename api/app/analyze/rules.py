"""Kurallı (LLM'siz) analiz: anahtar kelime + bütçe çözümleyici.

Konsept prototipteki (mobile/lib/demoAnalyze.ts) mantığın Python'a taşınmış ve geliştirilmiş hâli.
LLM kapalıysa, yetişmezse ya da geçersiz cevap verirse servis bu analizle cevap verir.
"""

import re
from dataclasses import dataclass
from difflib import SequenceMatcher

from app.analyze.text import fold, tr_lower
from app.schemas import LlmOutput, ParsedRequest

# --------------------------------------------------------------------------- kategori
# Türkçe ekler ve ünsüz yumuşaması (kulaklık → kulaklığı) için kök + \w* kullanılır.
CATEGORY_PATTERNS: list[tuple[str, str]] = [
    ("laptop", r"laptop\w*|dizüstü\w*|notebook\w*|bilgisayar\w*"),
    ("telefon", r"telefon\w*|cep telefon\w*|akıllı telefon\w*"),
    ("kulaklik", r"kulaklık\w*|kulaklığ\w*|airpods\w*|earbud\w*"),
    ("televizyon", r"televizyon\w*|\btv\b|\btv'\w*|smart tv"),
    (
        "ev-aleti",
        r"süpürge\w*|kahve makine\w*|blender\w*|\bütü\b|ütüs\w*|air ?fryer\w*|fritöz\w*|"
        r"tost makine\w*|kettle\w*|su ısıtıcı\w*|mikser\w*|robot süpürge\w*",
    ),
    # ---- güzellik (Faz 8). "bb krem" makyajdır; aynı cümlede en önce geçen kategori seçilir.
    (
        "makyaj",
        r"makyaj\w*|\bruj\w*|fondöten\w*|maskara\w*|eyeliner\w*|göz kalem\w*|far palet\w*|göz far\w*|"
        r"\ballık\w*|kapatıcı\w*|\bpudra\w*|dudak (?:parlatıcı|kalem)\w*|kaş kalem\w*|\bbb krem\w*|"
        r"\bcc krem\w*|\boje\w*|highlighter\w*|aydınlatıcı\w*|bronzer\w*|primer\w*",
    ),
    (
        "cilt-bakimi",
        r"cilt bakım\w*|nemlendirici\w*|güneş krem\w*|güneş koruyucu\w*|\bserum\w*|\btonik\w*|"
        r"yüz temizle\w*|temizleme jel\w*|göz krem\w*|\bpeeling\w*|yüz maske\w*|cilt krem\w*|\bkrem\w*",
    ),
    # ---- moda (Faz 8). "mont" kökü "montaj"ı yakalamasın diye tam kelime.
    (
        "giyim",
        r"giyim\w*|kıyafet\w*|\belbise\w*|tişört\w*|t-?shirt\w*|gömlek\w*|pantolon\w*|\bkot\b|"
        r"\bjean\w*|\betek\b|\beteğ\w*|\bmont\b|\bmontu\b|\bmontlar\w*|ceket\w*|kazak\w*|sweatshirt\w*|"
        r"hoodie\w*|hırka\w*|\bşort\w*|eşofman\w*|\bkaban\w*|\btayt\w*|\bbluz\w*|\byelek\w*|pijama\w*",
    ),
    (
        "ayakkabi",
        r"ayakkabı\w*|sneaker\w*|\bbot\b|\bbotu\b|\bbotlar\w*|çizme\w*|terlik\w*|sandalet\w*|"
        r"\bbabet\w*|topuklu\w*|loafer\w*|krampon\w*",
    ),
]

# Bilinen ürün serisi → kategori (kullanıcı kategori yazmasa da anlaşılır)
REFERENCE_CATEGORY = {
    "iphone": "telefon", "pixel": "telefon", "redmi": "telefon", "poco": "telefon",
    "macbook": "laptop", "thinkpad": "laptop", "ideapad": "laptop", "zenbook": "laptop",
    "vivobook": "laptop", "aspire": "laptop", "legion": "laptop", "xps": "laptop",
    "inspiron": "laptop", "pavilion": "laptop", "surface": "laptop",
    "airpods": "kulaklik", "buds": "kulaklik",
    # Demo katalogdaki uydurma markalar (supabase/seed.sql). Yalnızca ayırt edici adlar; "Oyun X", "Mini 32" gibi
    # sıradan kelimeler eklenmez (yoksa "oyun için" yanlışlıkla ürün sanılır). Gerçek mağaza verisi gelince silinebilir.
    "mira": "telefon", "lima": "telefon", "tuna": "telefon", "bora": "telefon", "sade": "telefon", "ege": "telefon",
    "vexa": "laptop", "lumen": "laptop", "kora": "laptop", "nova": "laptop", "orion": "laptop",
    "vista": "televizyon",
}  # fmt: skip
_SERIES = (
    "iphone|galaxy|macbook|airpods|pixel|redmi|poco|thinkpad|ideapad|zenbook|vivobook|aspire|legion|xps|inspiron|pavilion|surface|buds"
    "|mira|lima|tuna|bora|sade|ege|vexa|lumen|kora|nova|orion|vista"  # demo katalog markaları
)
_MODEL_TOKEN = re.compile(
    r"^(?:\d+[a-z]*|[a-z]\d+[a-z]*|pro|max|plus|ultra|air|mini|fe|se|lite|slim|book|gen\d?|note|flip|fold)$"
)
_REFERENCE_RE = re.compile(rf"\b({_SERIES})((?:\s+[a-z0-9]+){{1,3}})", re.IGNORECASE)

# --------------------------------------------------------------------------- amaç
PURPOSE_PATTERNS: list[tuple[str, str]] = [
    ("ders", r"\bders\w*|okul\w*|öğrenci\w*|üniversite\w*|\blise\w*|ödev\w*|sınav\w*"),
    ("yazılım", r"yazılım\w*|kodlama\w*|programlama\w*|programcı\w*"),
    ("oyun", r"\boyun\w*|gaming|\bfps\b|pubg|valorant|cs2|fortnite"),
    ("tasarım", r"tasarım\w*|grafik\w*|photoshop|illustrator|figma"),
    ("video", r"video\s*(?:düzenle\w*|kurgu\w*|montaj\w*)|\bkurgu\w*|\bmontaj\w*"),
    ("film", r"\bfilm\w*|\bdizi\w*|netflix|youtube|sinema\w*"),
    ("spor", r"\bspor\w*|antrenman\w*|fitness|\bgym\b|egzersiz\w*"),
    ("koşu", r"koşu\w*|koşmak\w*|koşar\w*|jogging"),
    ("günlük", r"günlük\w*|gündelik\w*|genel kullanım\w*"),
    ("iş", r"\biş\b|işte\b|ofis\w*"),
    ("toplantı", r"toplantı\w*|\bzoom\b|\bteams\b|görüntülü\w*|konferans\w*"),
    ("müzik", r"müzik\w*|şarkı\w*"),
    ("fotoğraf", r"fotoğraf\w*|kamera\w*|selfie"),
    ("seyahat", r"seyahat\w*|yolculuk\w*|uçak\w*|\bgezi\w*"),
    (
        "basit",
        r"basit\w*|\bannem\w*|\bbabam\w*|anneanne\w*|babaanne\w*|\bdedem\w*|\bninem\w*|yaşlı\w*",
    ),
    # ---- güzellik ve moda (Faz 8). Kısa kökler (kış→"kis", dağ→"dag") başka kelimeleri ("kişi", "dağıtım",
    # "kısa") yakalamasın diye tam kelime yazıldı.
    ("özel gün", r"özel gün\w*|düğün\w*|\bnişan\w*|\bdavet\w*|mezuniyet\w*|\bparti\w*|gece makyaj\w*|\bbalo\w*"),
    ("kış", r"\bkış\b|\bkışın\b|kışlık\w*|soğuk hava\w*|soğukta\b"),
    ("yaz", r"yazlık\w*|\byaz (?:için|ayı|aylarında|tatil\w*)|\byazın\b|\bplaj\w*|sıcak hava\w*|sıcakta\b"),
    ("yürüyüş", r"yürüyüş\w*|trekking|\bkamp\b|\bkampta\b|kampçılık\w*|\bdağ\b|\bdağda\b|outdoor"),
]

MUST_HAVE_PATTERNS: list[tuple[str, str]] = [
    ("kablosuz", r"kablosuz\w*|bluetooth\w*|wireless"),
    ("gürültü engelleme", r"gürültü\s*(?:engelle\w*|önle\w*|iptal\w*)|\banc\b"),
    ("5G", r"\b5g\b"),
    ("OLED", r"\bamoled\b|\boled\b"),
    ("4K", r"\b4k\b|\buhd\b"),
    ("SSD", r"\bssd\b"),
    ("hafif", r"\bhafif\w*"),
    ("uzun pil ömrü", r"pil ömr\w*|uzun pil\w*|batarya ömr\w*"),
    ("hızlı şarj", r"hızlı şarj\w*"),
    ("su geçirmez", r"su geçirmez\w*|suya dayanıklı\w*|\bipx\d\b"),
    ("NFC", r"\bnfc\b"),
    ("çift sim", r"çift\s*sim\w*"),
    ("dokunmatik ekran", r"dokunmatik\w*"),
    ("harici ekran kartı", r"harici ekran kart\w*|ayrı ekran kart\w*"),
    # ---- güzellik (Faz 8)
    ("yağlı cilt", r"yağlı cilt\w*|yağlı cild\w*|cildim yağlı|yağlanan cilt\w*"),
    ("kuru cilt", r"kuru cilt\w*|kuru cild\w*|cildim kuru"),
    ("karma cilt", r"karma cilt\w*|karma cild\w*|cildim karma"),
    ("hassas cilt", r"hassas cilt\w*|hassas cild\w*|cildim hassas"),
    ("akneye eğilimli", r"\bakne\w*|sivilce\w*"),
    ("SPF 50", r"\bspf\s*50\+?|\b50\s*spf\b|yüksek koruma\w*"),
    ("SPF", r"\bspf\b|güneş korumal\w*"),
    ("vegan", r"\bvegan\w*"),
    ("parfümsüz", r"parfümsüz\w*|kokusuz\w*"),
    ("mat", r"\bmat\b|\bmat bitiş\w*"),
    ("uzun süre kalıcı", r"kalıcı\w*|uzun süre kal\w*"),
    # ---- moda (Faz 8)
    ("pamuklu", r"\bpamuk\w*"),
    ("keten", r"\bketen\w*"),
    ("yün", r"\byün\b|\byünlü\b|\byünden\b"),
    ("deri", r"hakiki deri\w*|\bderi\b|\bderiden\b"),
]

_NEGATION = re.compile(
    r"\b(?:oynamıyor\w*|oynamam\w*|oynamayaca\w*|yok|değil|istemiyor\w*|istemem|istemiyoruz|gerekm\w*|gerek yok|"
    r"kullanmıy\w*|kullanmam\w*|kullanmayaca\w*|yapmıy\w*|yapmam\w*|ilgilenmiy\w*|"
    r"sevmem\w*|sevmiyor\w*|olmasın|olmasa|lazım değil)\b"
)
_CLAUSE_SPLIT = re.compile(r"[,.;!?\n]|\b(?:ama|fakat|ancak|lakin)\b")

# --------------------------------------------------------------------------- bütçe
_BUDGET_RE = re.compile(
    r"(?<![\w.,%])(?P<num>\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)"
    r"(?:\s*(?P<mult>bin(?:e|den|i|in)?\b|milyon\w*|k\b))?"
    r"(?:\s*(?P<cur>tl\b|₺|lira\w*))?"
)
_UNIT_AFTER = re.compile(
    r"^\s*(?:gb|tb|mb|inç|inc\b|inch|\"|”|hz|mah\b|wh\b|w\b|watt|mp\b|megapiksel|saat|gün|ay\b|yıl|yaş|"
    r"kg\b|cm\b|mm\b|kişi|adet|nit\b|bit\b|çekirdek|ghz|rpm|litre|lt\b|%|yüzde|taksit|ekran|"
    r"dakika|dk\b|sn\b|saniye|gram|gr\b|ml\b|mililitre|numara|beden|spf|ton\b|renk)"
)
_RANGE_BETWEEN = re.compile(r"^\s*(?:-|–|—|ile|ila|ve)\s*$")
_RANGE_AFTER = re.compile(r"^\s*(?:arası|arasında|arasi|arasinda|aralığında|aralığı)")
_MIN_WORDS = re.compile(
    r"\ben az\b|\bminimum\b|\bmin\b|\b(?:üzeri|üstü|üstünde|üzerinde|yukarı)\b|"
    r"(?:den|dan|dir|ten|tan) (?:fazla|çok|yukarı)"
)
_MAX_WORDS = re.compile(
    r"\ben fazla\b|\bkadar\b|\b(?:altı|altında|altinda|altına)\b|\bmaksimum\b|\bmax\b|geçmesin|aşmasın|"
    r"içinde|civarı|bütçe|bütçem|olsun|(?:den|dan|ten|tan) (?:az|aşağı)"
)
_CHEAPER = re.compile(r"daha (?:ucuz|uygun|ekonomik)|bütçeyi (?:düşür|azalt)")
_PRICIER = re.compile(r"daha pahalı|bütçeyi (?:artır|yükselt|arttır)")


@dataclass
class _Candidate:
    start: int
    end: int
    value: float
    has_marker: bool
    mult: str | None


def _to_value(num: str, mult: str | None) -> float:
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", num):
        value = float(num.replace(".", ""))
    else:
        value = float(num.replace(",", "."))
    if mult:
        value *= 1_000_000 if mult.startswith("milyon") else 1000
    return value


_RESOLUTION = re.compile(r"^\s*(?:tv|televizyon|ekran|çözünürlük\w*|görüntü|uhd|video|monitör|oled)")


def _raw_candidates(text: str) -> list[_Candidate]:
    out: list[_Candidate] = []
    for m in _BUDGET_RE.finditer(text):
        rest = text[m.end() : m.end() + 14]
        if _UNIT_AFTER.match(rest):
            continue
        # "4K tv", "8K ekran": k harfi bin değil, çözünürlüktür.
        if m.group("mult") == "k" and m.group("num") in ("2", "4", "8") and _RESOLUTION.match(rest):
            continue
        mult = m.group("mult")
        out.append(
            _Candidate(
                m.start(), m.end(), _to_value(m.group("num"), mult),
                bool(mult or m.group("cur")), mult,
            )  # fmt: skip
        )
    return out


def _acceptable(c: _Candidate) -> bool:
    if c.value > 10_000_000:
        return False
    if c.has_marker:
        return c.value >= 50
    # Tek başına sayı: bütçe sayılması için ≥ 1000 olmalı; yıl gibi görünenler hariç.
    return c.value >= 1000 and not (1990 <= c.value <= 2100)


def parse_budget(text: str) -> tuple[float | None, float | None]:
    """Metinden (en az, en çok) bütçeyi çıkarır. Örn: '25 bin' → (None, 25000)."""
    cands = _raw_candidates(text)

    # Aralık: "20-30 bin", "20 ile 30 bin arası"
    for first, second in zip(cands, cands[1:]):
        between = text[first.end : second.start]
        if not _RANGE_BETWEEN.match(between):
            continue
        has_after = bool(_RANGE_AFTER.match(text[second.end : second.end + 16]))
        hyphen = between.strip() in ("-", "–", "—")
        if not (has_after or (hyphen and second.has_marker)):
            continue
        low, high = first.value, second.value
        if not first.has_marker and second.mult and low < 1000:
            low *= 1_000_000 if second.mult.startswith("milyon") else 1000
        if low > high:
            low, high = high, low
        if _acceptable(_Candidate(0, 0, low, True, None)) and _acceptable(
            _Candidate(0, 0, high, True, None)
        ):
            return low, high

    budget_min: float | None = None
    budget_max: float | None = None
    usable = [(i, c) for i, c in enumerate(cands) if _acceptable(c)]
    for i, c in usable:
        prev_end = cands[i - 1].end if i > 0 else 0
        next_start = cands[i + 1].start if i + 1 < len(cands) else len(text)
        before = text[max(prev_end, c.start - 20) : c.start]
        after = text[c.end : min(next_start, c.end + 25)]
        window = before + " " + after
        is_min = bool(_MIN_WORDS.search(window))
        is_max = bool(_MAX_WORDS.search(window))
        if is_min and not is_max:
            budget_min = c.value if budget_min is None else max(budget_min, c.value)
        else:
            budget_max = c.value if budget_max is None else min(budget_max, c.value)
    if budget_min is not None and budget_max is not None and budget_min > budget_max:
        budget_min = None
    return budget_min, budget_max


# --------------------------------------------------------------------------- ana işlev
# Yazım hatası toleransı: "lptop", "telfon", "kulaklk" gibi kelimeler için (sadeleştirilmiş hâlleriyle).
FUZZY_CATEGORY_WORDS: list[tuple[str, str]] = [
    ("laptop", "laptop"), ("laptop", "dizustu"), ("laptop", "notebook"), ("laptop", "bilgisayar"),
    ("telefon", "telefon"), ("kulaklik", "kulaklik"), ("televizyon", "televizyon"),
    ("ev-aleti", "supurge"), ("ev-aleti", "airfryer"), ("ev-aleti", "blender"),
    ("makyaj", "makyaj"), ("makyaj", "fondoten"), ("makyaj", "maskara"),
    ("cilt-bakimi", "nemlendirici"), ("giyim", "kiyafet"), ("giyim", "pantolon"), ("giyim", "tisort"),
    ("ayakkabi", "ayakkabi"),
]  # fmt: skip
FUZZY_MIN_RATIO = 0.85
FUZZY_MIN_LENGTH = 5


def _fuzzy_category(text: str) -> str | None:
    best: tuple[float, str] | None = None
    for token in re.findall(r"[a-z]+", text):
        if len(token) < FUZZY_MIN_LENGTH:
            continue
        for category, word in FUZZY_CATEGORY_WORDS:
            # Ekleri ("telfonu", "lptopum") atmak için kelime boyuna yakın ön ekler de denenir.
            candidates = {token, token[: len(word)], token[: len(word) - 1], token[: len(word) + 1]}
            ratio = max(SequenceMatcher(None, c, word).ratio() for c in candidates if c)
            if ratio >= FUZZY_MIN_RATIO and (best is None or ratio > best[0]):
                best = (ratio, category)
    return best[1] if best else None


def _find_category(text: str) -> str | None:
    best: tuple[int, str] | None = None
    for category, pattern in CATEGORY_PATTERNS:
        m = re.search(pattern, text)
        if m and (best is None or m.start() < best[0]):
            best = (m.start(), category)
    if best:
        return best[1]
    return _fuzzy_category(text)


def _is_negated(text: str, end: int, stop: int | None = None) -> bool:
    """Eşleşmenin sonundan cümlecik sonuna (ya da `stop`a) kadar olumsuzluk sözü var mı?"""
    clause_end = len(text)
    m = _CLAUSE_SPLIT.search(text, end)
    if m:
        clause_end = m.start()
    if stop is not None:
        clause_end = min(clause_end, stop)
    # "X için ..." → X bir amaçtır; "için"den sonraki olumsuzluk X'e ait değildir.
    purpose = _PURPOSE_MARK.search(text, end, clause_end)
    if purpose:
        clause_end = purpose.start()
    return bool(_NEGATION.search(text[end:clause_end]))


# İki etiket arasında yalnızca bağlaç varsa ("oyun ve film yok") olumsuzluk ikisine de aittir.
_CONNECTOR_ONLY = re.compile(r"^\s*(?:ve|veya|ya da|yada|ile|hem|ne)?\s*$")
_PURPOSE_MARK = re.compile(r"\b(?:için|icin)\b")


def _scan(text: str, patterns: list[tuple[str, str]]) -> tuple[list[str], list[str]]:
    """(olumlu, olumsuz) etiket listeleri; metindeki geçiş sırasına göre.

    Olumsuzluk yalnızca kendisinden SONRAKİ ilk etikete kadar aranır. Böylece
    "ders ve yazılım için laptop, oyun oynamıyorum" cümlesinde yalnızca "oyun" olumsuz olur
    (eskiden virgülsüz yazınca "ders" ve "yazılım" da olumsuz sanılıyordu).
    """
    spans: list[tuple[int, int, str]] = []
    for label, pattern in patterns:
        m = re.search(pattern, text)
        if m:
            spans.append((m.start(), m.end(), label))
    spans.sort()
    negs: list[bool] = [False] * len(spans)
    for i in range(len(spans) - 1, -1, -1):
        start, end, _ = spans[i]
        nxt = spans[i + 1] if i + 1 < len(spans) else None
        if nxt and nxt[0] >= end and _CONNECTOR_ONLY.match(text[end : nxt[0]]):
            negs[i] = negs[i + 1]
        else:
            negs[i] = _is_negated(text, end, nxt[0] if nxt and nxt[0] >= end else None)
    positive = [label for (_, _, label), neg in zip(spans, negs) if not neg]
    negative = [label for (_, _, label), neg in zip(spans, negs) if neg]
    return positive, negative


def _find_reference(text: str) -> str | None:
    for m in _REFERENCE_RE.finditer(text):
        tokens: list[str] = []
        for token in m.group(2).split():
            if _MODEL_TOKEN.match(token):
                tokens.append(token)
            else:
                break
        if tokens:
            return f"{m.group(1)} {' '.join(tokens)}"
    return None


# Beden ve ayakkabı numarası (Faz 8): "M beden", "beden L", "38 beden", "42 numara", "numaram 41".
# Ölçüt olarak must_have'e "beden: M" / "numara: 42" biçiminde yazılır; öneride ürünün beden listesiyle karşılaştırılır.
_LETTER_SIZE = r"(xxs|xs|s|m|l|xl|xxl|xxxl|2xl|3xl)"
_SIZE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("beden", re.compile(rf"\b{_LETTER_SIZE}\s*beden\w*|\bbeden\w*\s*{_LETTER_SIZE}\b")),
    ("beden", re.compile(r"\b(3[2-9]|4\d|5[0-6])\s*beden\w*|\bbeden\w*\s*(3[2-9]|4\d|5[0-6])\b")),
    ("numara", re.compile(r"\b(3[5-9]|4[0-8])(?:[.,]5)?\s*numara\w*|\bnumara\w*\s*(3[5-9]|4[0-8])\b")),
]


def find_sizes(text: str) -> list[str]:
    out: list[str] = []
    for kind, pattern in _SIZE_PATTERNS:
        m = pattern.search(text)
        if m:
            value = next(g for g in m.groups() if g)
            label = f"{kind}: {value.upper()}"
            if not any(x.startswith(kind + ":") for x in out):
                out.append(label)
    return out


def _round_budget(value: float) -> float:
    step = 500 if value >= 5000 else 100
    return float(max(step, round(value / step) * step))


def _merge(context: ParsedRequest | None, new: LlmOutput) -> LlmOutput:
    """Önceki ölçütlerle yeni mesajı birleştirir: yeni söylenen eskisinin üstüne yazar."""
    if context is None:
        return new
    exclude = [*new.exclude, *(x for x in context.exclude if x not in new.purposes)]
    purposes = [
        *(x for x in context.purposes if x not in new.exclude),
        *new.purposes,
    ]
    # Yeni bütçe yalnızca bir yönü söylediyse diğer yön korunur (en az ≤ en çok kalacak şekilde).
    budget_min = new.budget_min if new.budget_min is not None else context.budget_min
    budget_max = new.budget_max if new.budget_max is not None else context.budget_max
    if budget_min is not None and budget_max is not None and budget_min > budget_max:
        budget_min = None
    reference = new.reference_product or (
        context.reference_product.label if context.reference_product else None
    )
    return LlmOutput(
        category=new.category or context.category,
        budget_min=budget_min,
        budget_max=budget_max,
        purposes=purposes[:8],
        must_have=[*context.must_have, *new.must_have][:8],
        exclude=exclude[:8],
        reference_product=reference,
    )


def analyze_rules(raw_text: str, context: ParsedRequest | None = None) -> LlmOutput:
    """Metni anahtar kelime ve bütçe kurallarıyla çözümler. Bilinmeyen alan boş/None kalır."""
    text = fold(tr_lower(raw_text))

    reference = _find_reference(text)
    category = _find_category(text)
    if category is None and reference:
        category = REFERENCE_CATEGORY.get(reference.split()[0])

    purposes, purposes_negated = _scan(text, PURPOSE_PATTERNS)
    must_have, must_have_negated = _scan(text, MUST_HAVE_PATTERNS)
    if "SPF 50" in must_have and "SPF" in must_have:
        must_have.remove("SPF")  # "SPF 50" zaten SPF'li demek
    must_have += [x for x in find_sizes(text) if x not in must_have]
    budget_min, budget_max = parse_budget(text)

    # "daha ucuz olsun" gibi devam mesajları: önceki bütçeye göre ayarla.
    if context and context.budget_max and budget_max is None:
        if _CHEAPER.search(text):
            budget_max = _round_budget(context.budget_max * 0.8)
        elif _PRICIER.search(text):
            budget_max = _round_budget(context.budget_max * 1.25)

    new = LlmOutput(
        category=category,  # type: ignore[arg-type]
        budget_min=budget_min,
        budget_max=budget_max,
        purposes=purposes[:8],
        must_have=must_have[:8],
        exclude=[*purposes_negated, *must_have_negated][:8],
        reference_product=reference,
    )
    return _merge(context, new)


# --------------------------------------------------------------------------- sohbet
# Ürün isteği olmayan kısa mesajlar (selam, teşekkür...). Öncelik sırası önemlidir.
SMALLTALK_PATTERNS: list[tuple[str, str]] = [
    ("tesekkur", r"teşekkür\w*|\bsağ ?ol\w*|\btşk\w*|\beyvallah\b|\bmersi\b"),
    ("veda", r"görüşürüz|hoşça kal\w*|\bbye\b|bay bay|iyi geceler"),
    ("kotu", r"kötüyüm|kötü\b|moralim bozuk|berbat\w*|üzgünüm|canım sıkkın|yorgunum|idare etmiyor"),
    (
        "iyiyim",
        r"^\W*(?:ben de |bende |valla |çok )?(?:iyiyim|iyi\b(?!\s*(?:akşam|gün|gece|bayram))|süper\w*|harika\w*|fena değil|idare eder|"
        r"çok şükür|şükür|eh işte|takılıyoruz|bomba)",
    ),
    ("nasilsin", r"\bnaber\b|\bnbr\b|nasılsın\w*|ne haber|napıyorsun|naptın|nasıl gidiyor"),
    ("yardim", r"ne yapabil\w*|nasıl kullan\w*|\byardım\w*|\bkimsin\b|\bnesin\b|ne işe yar\w*"),
    ("selam", r"^\W*(?:kanka\w*\s*)?(?:merhaba\w*|selam\w*|slm|mrb|hey|hi|hello|günaydın|iyi akşamlar|iyi günler)\b"),
]


def is_empty(out: LlmOutput) -> bool:
    return not (
        out.category or out.budget_min or out.budget_max or out.purposes
        or out.must_have or out.exclude or out.reference_product
    )  # fmt: skip


def detect_smalltalk(raw_text: str) -> str | None:
    """Mesaj hiçbir ürün ölçütü içermiyorsa sohbet türünü döndürür; ölçüt varsa None."""
    if not is_empty(analyze_rules(raw_text)):
        return None
    text = fold(tr_lower(raw_text))
    for kind, pattern in SMALLTALK_PATTERNS:
        if re.search(pattern, text):
            return kind
    return "anlasilmadi"


# --------------------------------------------------------------------------- sadeleştirme
# Kalıplar okunaklı olsun diye yukarıda Türkçe harflerle yazıldı. Metin fold() ile sadeleştirildiği
# için kalıplar da burada bir kez sadeleştirilir (etiketler, ör. "yazılım", Türkçe kalır).
def _fold_pairs(pairs: list[tuple[str, str]]) -> list[tuple[str, str]]:
    return [(label, fold(pattern)) for label, pattern in pairs]


def _fold_re(compiled: re.Pattern[str]) -> re.Pattern[str]:
    return re.compile(fold(compiled.pattern), compiled.flags)


CATEGORY_PATTERNS = _fold_pairs(CATEGORY_PATTERNS)
PURPOSE_PATTERNS = _fold_pairs(PURPOSE_PATTERNS)
MUST_HAVE_PATTERNS = _fold_pairs(MUST_HAVE_PATTERNS)
SMALLTALK_PATTERNS = _fold_pairs(SMALLTALK_PATTERNS)
_NEGATION = _fold_re(_NEGATION)
_CLAUSE_SPLIT = _fold_re(_CLAUSE_SPLIT)
_BUDGET_RE = _fold_re(_BUDGET_RE)
_UNIT_AFTER = _fold_re(_UNIT_AFTER)
_RESOLUTION = _fold_re(_RESOLUTION)
_RANGE_AFTER = _fold_re(_RANGE_AFTER)
_MIN_WORDS = _fold_re(_MIN_WORDS)
_MAX_WORDS = _fold_re(_MAX_WORDS)
_CHEAPER = _fold_re(_CHEAPER)
_PRICIER = _fold_re(_PRICIER)
