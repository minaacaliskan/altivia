"""Dil modeli seçimi: Claude (ücretli) ya da Gemini (ücretsiz katmanı var).

Anahtar .env'den okunur. ANTHROPIC_API_KEY doluysa Claude, değilse GEMINI_API_KEY doluysa Gemini kullanılır.
İkisi de boşsa servis kurallı analizle çalışır. Çıktının doğrulanması (şema, uydurma kontrolü) iki model için de aynıdır.
"""

from types import SimpleNamespace
from typing import Any

import anthropic
import httpx

from app.config import Settings

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
# Gemini'de "düşünme" payı da bu sınırdan harcanır; cevap yarım kalmasın diye en az bu kadar yer verilir.
GEMINI_MIN_TOKENS = 2048


class GeminiError(Exception):
    """Gemini isteği başarısız. Mesajda anahtar ya da kullanıcı metni bulunmaz."""


LLM_ERRORS = (anthropic.APIError, GeminiError)


class GeminiClient:
    """Anthropic istemcisinin kullandığımız tek işlevini (`messages.create`) Gemini ile sağlar."""

    def __init__(self, api_key: str, timeout: float, transport: httpx.AsyncBaseTransport | None = None):
        self._api_key = api_key
        self._timeout = timeout
        self._transport = transport
        self.messages = SimpleNamespace(create=self._create)

    async def _create(self, *, model: str, max_tokens: int, system: str, messages: list[dict[str, str]]) -> Any:
        body = {
            "system_instruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": m["content"]}]} for m in messages],
            "generationConfig": {
                "maxOutputTokens": max(max_tokens, GEMINI_MIN_TOKENS),
                "responseMimeType": "application/json",
            },
        }
        try:
            async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as http:
                # Anahtar adreste değil başlıkta gider: adresler kayıtlara (log) yazılabilir.
                res = await http.post(
                    GEMINI_URL.format(model=model), json=body, headers={"x-goog-api-key": self._api_key}
                )
        except httpx.HTTPError as exc:
            raise GeminiError(type(exc).__name__) from None
        if res.status_code != 200:
            raise GeminiError(f"HTTP {res.status_code}")
        try:
            parts = res.json()["candidates"][0]["content"]["parts"]
            text = "".join(p["text"] for p in parts if "text" in p and not p.get("thought"))
        except (ValueError, KeyError, IndexError, TypeError):
            raise GeminiError("beklenmeyen cevap") from None
        return SimpleNamespace(content=[SimpleNamespace(type="text", text=text)])


def llm_provider(settings: Settings) -> str | None:
    if settings.anthropic_api_key:
        return "claude"
    return "gemini" if settings.gemini_api_key else None


def llm_model(settings: Settings) -> str:
    return settings.gemini_model if llm_provider(settings) == "gemini" else settings.anthropic_model


def make_client(settings: Settings) -> Any:
    if llm_provider(settings) == "gemini":
        return GeminiClient(settings.gemini_api_key or "", settings.llm_budget_seconds)
    return anthropic.AsyncAnthropic(
        api_key=settings.anthropic_api_key, max_retries=0, timeout=settings.llm_budget_seconds
    )
