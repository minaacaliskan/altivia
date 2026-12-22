"""Ücretsiz dil modeli seçeneği (Gemini): sağlayıcı seçimi, istek biçimi, hata → kurallı yedek. Ağ kullanılmaz."""

import asyncio
import json

import anthropic
import httpx
import pytest

from app.analyze.llm import LlmAnalyzer
from app.config import Settings
from app.llm_client import GeminiClient, llm_model, llm_provider, make_client
from tests.test_llm import GOOD


def settings(**kw):
    return Settings(_env_file=None, **{"anthropic_api_key": None, "gemini_api_key": None, **kw})


def analyzer(handler):
    s = settings(gemini_api_key="gizli")
    return LlmAnalyzer(s, client=GeminiClient("gizli", 2.0, httpx.MockTransport(handler)))


def reply(text):
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": text}]}}]})


def test_provider_choice():
    assert llm_provider(settings()) is None
    assert llm_provider(settings(gemini_api_key="g")) == "gemini"
    assert llm_model(settings(gemini_api_key="g")).startswith("gemini")
    both = settings(gemini_api_key="g", anthropic_api_key="a")
    assert llm_provider(both) == "claude" and isinstance(make_client(both), anthropic.AsyncAnthropic)
    assert LlmAnalyzer(settings()).enabled is False
    assert LlmAnalyzer(settings(gemini_api_key="g")).enabled is True


def test_request_shape_and_valid_reply():
    seen = {}

    def handler(request):
        seen["url"], seen["key"] = str(request.url), request.headers["x-goog-api-key"]
        seen["body"] = json.loads(request.content)
        return reply(GOOD)

    result = asyncio.run(analyzer(handler).analyze("ders için 25 bin laptop ali@ornek.com", None))
    assert result is not None and result.category == "laptop" and result.budget_max == 25000
    assert "gizli" not in seen["url"] and seen["key"] == "gizli"  # anahtar adreste gitmez
    user = seen["body"]["contents"][0]["parts"][0]["text"]
    assert "ali@ornek.com" not in user  # kişisel veri gitmez
    assert "<kullanici_mesaji>" in user and "laptop" not in seen["url"]
    assert "istek çözümleyici" in seen["body"]["system_instruction"]["parts"][0]["text"]


@pytest.mark.parametrize("status", [400, 403, 404, 429, 500])
def test_http_error_falls_back(status):
    assert asyncio.run(analyzer(lambda r: httpx.Response(status)).analyze("laptop", None)) is None


@pytest.mark.parametrize("body", [{}, {"candidates": []}, {"candidates": [{"finishReason": "MAX_TOKENS"}]}])
def test_unexpected_reply_falls_back(body):
    assert asyncio.run(analyzer(lambda r: httpx.Response(200, json=body)).analyze("laptop", None)) is None


def test_connection_error_falls_back():
    def handler(request):
        raise httpx.ConnectError("yok")

    assert asyncio.run(analyzer(handler).analyze("laptop", None)) is None


def test_thought_parts_are_ignored():
    body = {"candidates": [{"content": {"parts": [{"text": "düşünce {", "thought": True}, {"text": GOOD}]}}]}
    result = asyncio.run(analyzer(lambda r: httpx.Response(200, json=body)).analyze("25 bin laptop", None))
    assert result is not None and result.category == "laptop"
