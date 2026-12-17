"""Ortam değişkenlerinden okunan ayarlar. Gizli anahtarlar yalnızca burada, sunucuda okunur."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

API_VERSION = "0.1.0"
MAX_TEXT_LENGTH = 500  # güvenlik ilkesi: serbest metin ≤ 500 karakter


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    anthropic_api_key: str | None = None
    anthropic_model: str = "claude-sonnet-5-5"
    supabase_url: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None
    trust_proxy_headers: bool = False

    rate_limit_per_minute: int = 10
    cache_ttl_seconds: int = 600  # aynı istek için 10 dk önbellek
    cache_max_items: int = 1000
    # Toplam 10 sn sınırının içinde kalmak için LLM'e verilen süre (iki deneme dahil).
    llm_budget_seconds: float = 8.0
    catalog_timeout_seconds: float = 1.5


@lru_cache
def get_settings() -> Settings:
    return Settings()
