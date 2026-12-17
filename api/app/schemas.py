"""İstek/cevap şemaları (API sözleşmesi bölüm 2). Bilinmeyen alan reddedilir."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

from app.config import MAX_TEXT_LENGTH

CategoryId = Literal["laptop", "telefon", "kulaklik", "televizyon", "ev-aleti"]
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
