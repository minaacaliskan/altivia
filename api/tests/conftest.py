import jwt
import pytest
from fastapi.testclient import TestClient

from app.analyze.catalog import NullCatalog
from app.analyze.llm import LlmAnalyzer
from app.analyze.service import AnalyzeService
from app.cache import TTLCache
from app.config import Settings, get_settings
from app.main import create_app, get_service
from app.ratelimit import RateLimiter, get_limiter

JWT_SECRET = "test-secret-test-secret-test-secret-1234"


class FakeLlm:
    """LLM yerine geçer: hazır cevap verir ve kaç kez çağrıldığını sayar."""

    def __init__(self, result=None):
        self.result = result
        self.calls = 0

    @property
    def enabled(self):
        return self.result is not None

    async def analyze(self, text, context):
        self.calls += 1
        return self.result


def make_token(sub="user-1", secret=JWT_SECRET, exp_delta=3600, aud="authenticated"):
    import time

    return jwt.encode(
        {"sub": sub, "aud": aud, "exp": int(time.time()) + exp_delta}, secret, algorithm="HS256"
    )


@pytest.fixture
def settings():
    return Settings(
        _env_file=None,
        supabase_jwt_secret=JWT_SECRET,
        anthropic_api_key=None,
        supabase_url=None,
    )


@pytest.fixture
def fake_llm():
    return FakeLlm()


@pytest.fixture
def client(settings, fake_llm):
    app = create_app()
    service = AnalyzeService(fake_llm, NullCatalog(), TTLCache(600, 100))
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_service] = lambda: service
    limiter = RateLimiter(settings.rate_limit_per_minute)
    app.dependency_overrides[get_limiter] = lambda: limiter
    return TestClient(app)
