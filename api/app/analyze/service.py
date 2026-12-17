"""Analiz akışı: önbellek → LLM → (olmazsa) kurallı yedek → referans ürün doğrulama → kartlar."""

import hashlib
import random
import re
import json
import logging

from app.analyze.catalog import Catalog
from app.analyze.llm import LlmAnalyzer
from app.analyze.rules import analyze_rules, detect_smalltalk
from app.analyze.text import fold, money, normalize_space, tr_lower
from app.analyze.weights import feature_weights
from app.cache import TTLCache
from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    Chip,
    Clarification,
    LlmOutput,
    ParsedRequest,
)

log = logging.getLogger("altivia.api")

CATEGORY_LABELS = {
    "laptop": "Laptop",
    "telefon": "Telefon",
    "kulaklik": "Kulaklık",
    "televizyon": "Televizyon",
    "ev-aleti": "Küçük ev aleti",
}
CATEGORY_OPTIONS = ["Laptop", "Telefon", "Kulaklık", "Televizyon"]

PURPOSE_QUESTIONS: dict[str, tuple[str, list[str]]] = {
    "laptop": ("Laptopu en çok ne için kullanacaksın?", ["Ders", "İş", "Oyun", "Tasarım"]),
    "telefon": ("Telefonu en çok ne için kullanacaksın?", ["Günlük", "Fotoğraf", "Oyun", "İş"]),
    "kulaklik": ("Kulaklığı en çok nerede kullanacaksın?", ["Spor", "Oyun", "Günlük", "Toplantı"]),
    "televizyon": ("Televizyonda en çok ne yapacaksın?", ["Film", "Oyun", "Spor", "Günlük"]),
    "ev-aleti": ("Bu ürünü ne için kullanacaksın?", ["Günlük", "Temizlik", "Mutfak"]),
}
BUDGET_OPTIONS: dict[str, list[int]] = {
    "laptop": [15_000, 25_000, 40_000, 60_000],
    "telefon": [10_000, 20_000, 35_000, 60_000],
    "kulaklik": [1_000, 3_000, 6_000, 12_000],
    "televizyon": [15_000, 25_000, 40_000, 70_000],
    "ev-aleti": [1_000, 3_000, 6_000, 12_000],
}


# Sohbet cevapları sabit metindir (LLM üretmez → uydurma/enjeksiyon riski yok).
# Marka tonu: kısa, samimi, "sen" dili; cevap başına en fazla bir emoji.
# Her tür için birkaç seçenek var, her seferinde aynı cümle gelmesin diye rastgele seçilir.
# ask: ardından "Hangi tür ürün arıyorsun?" sorusu gösterilsin mi? (aynı anda tek soru kuralı)
SMALLTALK_REPLIES: dict[str, tuple[list[str], bool]] = {
    "selam": (
        ["Merhaba! 👋 Aradığın ürünü birlikte bulalım.", "Selam! 👋 Sana uygun ürünü bulmak için buradayım."],
        True,
    ),
    "nasilsin": (
        ["İyiyim, sağ ol! Sen nasılsın? 😊", "Çok iyiyim, sorduğun için teşekkürler! Sen nasılsın? 😊"],
        False,
    ),
    "iyiyim": (
        ["Sevindim! 😊 Hadi sana güzel bir şey bulalım.", "Harika! 🙌 O zaman aradığın ürüne birlikte bakalım."],
        True,
    ),
    "kotu": (
        ["Üzüldüm, umarım günün düzelir. 💜 İstersen bir şeylere birlikte bakalım, acele yok."],
        False,  # moral bozukken üstüne soru ve seçenek yığmıyoruz
    ),
    "yardim": (
        [
            "Ben ALTIVIA'nın alışveriş asistanıyım ✨ Ne almak istediğini, bütçeni ve ne için "
            "kullanacağını yazarsan sana en uygun ürünleri nedenleriyle gösteririm."
        ],
        True,
    ),
    "tesekkur": (
        ["Rica ederim! 😊 Başka bir şeye bakmak istersen buradayım.", "Ne demek, her zaman! 😊"],
        False,
    ),
    "veda": (["Görüşürüz! 👋 Ne zaman istersen buradayım.", "Hoşça kal, kendine iyi bak! 👋"], False),
    "anlasilmadi": (["Hmm, bunu tam anlayamadım 🤔 Ben alışverişte yardımcı oluyorum."], True),
}

# Kullanıcı "kanka" diye hitap ederse aynı samimiyetle cevap verilir.
CASUAL_REPLIES: dict[str, list[str]] = {
    "selam": ["Selam kanka! 👋 Aradığın ürünü birlikte bulalım."],
    "nasilsin": ["İyiyim kanka, sağ ol! Sen nasılsın? 😊"],
    "iyiyim": ["Süper kanka! 🙌 Hadi sana güzel bir şey bulalım."],
    "tesekkur": ["Ne demek kanka, her zaman! 😊"],
    "veda": ["Görüşürüz kanka! 👋"],
}
_CASUAL = re.compile(r"\bkank\w*|\bkanki\b")


# Kullanıcı günün saatine göre selam verdiyse aynı selamla karşılık verilir.
TIMED_GREETINGS: list[tuple[str, str, str]] = [
    ("selam", "gunaydin", "Günaydın! ☀️ Aradığın ürünü birlikte bulalım."),
    ("selam", "iyi gunler", "İyi günler! 👋 Aradığın ürünü birlikte bulalım."),
    ("selam", "iyi aksamlar", "İyi akşamlar! 🌆 Aradığın ürünü birlikte bulalım."),
    ("veda", "iyi geceler", "İyi geceler! 🌙 Ne zaman istersen buradayım."),
]


def smalltalk_reply(kind: str, text: str) -> tuple[str, bool]:
    options, ask = SMALLTALK_REPLIES[kind]
    folded = fold(tr_lower(text))
    for timed_kind, words, reply in TIMED_GREETINGS:
        if kind == timed_kind and words in folded:
            return reply, ask
    if _CASUAL.search(tr_lower(text)) and kind in CASUAL_REPLIES:
        options = CASUAL_REPLIES[kind]
    return random.choice(options), ask


def build_chips(parsed: ParsedRequest) -> list[Chip]:
    chips: list[Chip] = []
    if parsed.category:
        chips.append(Chip(field="category", label=CATEGORY_LABELS[parsed.category]))
    if parsed.budget_min is not None:
        chips.append(Chip(field="budget_min", label=f"≥ {money(parsed.budget_min)} TL"))
    if parsed.budget_max is not None:
        chips.append(Chip(field="budget_max", label=f"≤ {money(parsed.budget_max)} TL"))
    if parsed.purposes:
        chips.append(Chip(field="purposes", label=", ".join(parsed.purposes)))
    if parsed.must_have:
        chips.append(Chip(field="must_have", label=", ".join(parsed.must_have)))
    if parsed.exclude:
        chips.append(Chip(field="exclude", label=", ".join(f"{x} yok" for x in parsed.exclude)))
    if parsed.reference_product:
        chips.append(
            Chip(field="reference_product", label=f"Benzer ürün: {parsed.reference_product.label}")
        )
    return chips


def build_clarification(parsed: ParsedRequest) -> Clarification | None:
    """Aynı anda en fazla BİR soru: önce kategori, sonra amaç, sonra bütçe (H4)."""
    if parsed.category is None and parsed.reference_product is None:
        return Clarification(
            field="category",
            question="Hangi tür ürün arıyorsun?",
            options=CATEGORY_OPTIONS,
        )
    category = parsed.category
    if category is None:
        return None  # referans ürün var; kategorisi katalogdan bilinir
    if not parsed.purposes and parsed.reference_product is None:
        question, options = PURPOSE_QUESTIONS[category]
        return Clarification(field="purposes", question=question, options=options)
    if parsed.budget_max is None and parsed.budget_min is None and parsed.reference_product is None:
        return Clarification(
            field="budget_max",
            question="Bütçen ne kadar?",
            options=[f"{money(v)} TL'ye kadar" for v in BUDGET_OPTIONS[category]],
        )
    return None




def cache_key(req: AnalyzeRequest) -> str:
    """Aynı istek = aynı metin (büyük/küçük harf ve boşluk farkı yok sayılır) + aynı bağlam."""
    payload = {
        "text": normalize_space(tr_lower(req.text)),
        "context": req.context.model_dump() if req.context else None,
    }
    return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()


class AnalyzeService:
    def __init__(self, llm: LlmAnalyzer, catalog: Catalog, cache: TTLCache[AnalyzeResponse]):
        self._llm = llm
        self._catalog = catalog
        self._cache = cache

    async def analyze(self, req: AnalyzeRequest) -> AnalyzeResponse:
        key = cache_key(req)
        hit = self._cache.get(key)
        if hit is not None:
            return hit.model_copy(update={"cache_hit": True})

        raw: LlmOutput | None = await self._llm.analyze(req.text, req.context)
        source = "llm"
        if raw is None:
            raw = analyze_rules(req.text, req.context)
            source = "rules"

        reference = None
        if raw.reference_product:
            reference = await self._catalog.find_reference(raw.reference_product, raw.category)

        parsed = ParsedRequest(
            category=raw.category,
            budget_min=raw.budget_min,
            budget_max=raw.budget_max,
            purposes=raw.purposes,
            must_have=raw.must_have,
            exclude=raw.exclude,
            reference_product=reference,
        )
        reply = None
        clarification = build_clarification(parsed)
        smalltalk = detect_smalltalk(req.text)
        if smalltalk == "anlasilmadi" and req.context is not None:
            # Önceki ölçütler varken gelen "daha ucuz olsun" gibi mesajlar devam mesajıdır, sohbet değil.
            smalltalk = None
        if smalltalk is not None:
            reply, ask = smalltalk_reply(smalltalk, req.text)
            if not ask and clarification and clarification.field == "category":
                clarification = None
        response = AnalyzeResponse(
            parsed=parsed,
            chips=build_chips(parsed),
            clarification=clarification,
            reply=reply,
            feature_weights=feature_weights(parsed.category, parsed.purposes, parsed.exclude),
            source=source,  # type: ignore[arg-type]
            cache_hit=False,
        )
        # Yalnızca LLM sonucu önbelleğe alınır (maliyet); kurallı sonuç zaten ucuz ve geçicidir.
        if source == "llm":
            self._cache.set(key, response)
        return response
