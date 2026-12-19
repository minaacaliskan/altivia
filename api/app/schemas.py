"""İstek/cevap şemaları (API sözleşmesi bölüm 2). Bilinmeyen alan reddedilir."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

from app.categories import CATEGORY_IDS
from app.config import MAX_TEXT_LENGTH

# Kategori listesi tek yerden gelir (app/categories.py); LLM başka bir kategori yazarsa şema reddeder.
CategoryId = Literal[CATEGORY_IDS]  # type: ignore[valid-type]
ClarifyField = Literal["category", "purposes", "budget_max"]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
MAX_BUDGET = 10_000_000


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ReferenceProduct(StrictModel):
    product_id: str = Field(max_length=64)
    label: str = Field(max_length=120)


def _clean_list(items: list[str]) -> list[str]:
    """Küçük harfe çevirmeden boşlukları temizler, tekrarları atar, sırayı korur."""
    seen: set[str] = set()
    out: list[str] = []
    for item in items:
        key = item.strip()
        if key and key.casefold() not in seen:
            seen.add(key.casefold())
            out.append(key)
    return out


class Criteria(StrictModel):
    """Ortak ölçüt alanları (LLM çıktısı ve `parsed` aynı kurallarla doğrulanır)."""

    category: CategoryId | None = None
    budget_min: float | None = Field(default=None, ge=0, le=MAX_BUDGET)
    budget_max: float | None = Field(default=None, gt=0, le=MAX_BUDGET)
    purposes: list[ShortText] = Field(default_factory=list, max_length=8)
    must_have: list[ShortText] = Field(default_factory=list, max_length=8)
    exclude: list[ShortText] = Field(default_factory=list, max_length=8)

    @field_validator("purposes", "must_have", "exclude")
    @classmethod
    def _dedupe(cls, value: list[str]) -> list[str]:
        return _clean_list(value)

    @model_validator(mode="after")
    def _budget_order(self):
        if self.budget_min is not None and self.budget_max is not None:
            if self.budget_min > self.budget_max:
                raise ValueError("budget_min, budget_max'tan büyük olamaz")
        return self


class ParsedRequest(Criteria):
    currency: Literal["TRY"] = "TRY"
    reference_product: ReferenceProduct | None = None


class LlmOutput(Criteria):
    """LLM'den beklenen şema. Ürün kimliği LLM'den gelmez; yalnızca model adı metni gelir."""

    reference_product: str | None = Field(default=None, max_length=80)


class AnalyzeRequest(StrictModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT_LENGTH)
    context: ParsedRequest | None = None

    @field_validator("text")
    @classmethod
    def _not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("boş mesaj")
        return value


class Chip(BaseModel):
    field: str
    label: str


class Clarification(BaseModel):
    field: ClarifyField
    question: str
    options: list[str]


class AnalyzeResponse(BaseModel):
    parsed: ParsedRequest
    chips: list[Chip]
    clarification: Clarification | None
    # Ürün isteği olmayan mesajlara (selam, teşekkür...) hazır, kısa cevap. LLM yazmaz.
    reply: str | None = None
    # Sözleşmeye eklenen uyumlu alan: amaçlara göre özellik ağırlıkları (Faz 7 kullanır).
    feature_weights: dict[str, float]
    source: Literal["llm", "rules"]
    cache_hit: bool


# ------------------------------------------------------------------ /v1/recommend (Faz 7)


class RecommendRequest(StrictModel):
    """`text` (serbest metin, isteğe bağlı `context`) VEYA `parsed` (kullanıcının düzelttiği ölçütler)."""

    text: str | None = Field(default=None, min_length=1, max_length=MAX_TEXT_LENGTH)
    context: ParsedRequest | None = None
    parsed: ParsedRequest | None = None
    limit: int = Field(default=5, ge=1, le=5)

    @model_validator(mode="after")
    def _one_of(self):
        if (self.text is None) == (self.parsed is None):
            raise ValueError("text veya parsed alanlarından tam olarak biri gönderilmeli")
        if self.text is not None and not self.text.strip():
            raise ValueError("boş mesaj")
        if self.parsed is not None and self.context is not None:
            raise ValueError("parsed ile context birlikte gönderilmez")
        return self


class Money(BaseModel):
    price: float
    currency: str


class ReferenceInfo(BaseModel):
    product_id: str
    label: str
    best_offer: Money


class ProductOut(BaseModel):
    id: str
    category_id: str
    brand: str
    model_name: str
    variant: str | None
    image_url: str | None
    is_demo: bool


class OfferOut(BaseModel):
    store_name: str
    price: float
    currency: str
    url: str
    checked_at: str
    is_stale: bool
    source: str
    is_demo: bool


class Scores(BaseModel):
    fp: int = Field(ge=0, le=100)
    fp_partial: bool
    suitability: int | None = Field(default=None, ge=0, le=100)
    efficiency: int = Field(ge=0, le=100)
    similarity: float | None = Field(default=None, ge=0, le=1)


class Savings(BaseModel):
    amount: float
    currency: str
    vs_product_id: str


class BudgetFit(BaseModel):
    remaining: float


class Reason(BaseModel):
    summary: str
    highlights: list[str]
    weaknesses: list[str]
    budget_fit: BudgetFit | None
    # Puanı kısmi yapan, katalogda bilgisi olmayan özellikler ("Pil" → "Pil bilgisi yok").
    missing: list[str] = Field(default_factory=list)


class Recommendation(BaseModel):
    rank: int
    is_best: bool  # "En mantıklı seçim" vurgusu (yalnızca 1. sıradaki)
    product: ProductOut
    best_offer: OfferOut
    scores: Scores
    savings: Savings | None
    reason: Reason


class RecommendResponse(BaseModel):
    parsed: ParsedRequest
    chips: list[Chip]
    clarification: Clarification | None
    reply: str | None = None
    reference: ReferenceInfo | None
    recommendations: list[Recommendation]
    # Bütçede ürün yoksa kategorideki en düşük fiyat (bütçeyi artırma önerisi için; katalogdan gelir).
    cheapest_in_category: Money | None = None
    source: Literal["llm", "rules"]
    fallback_used: bool
    generated_at: str
