"""Ortam değişkenlerinden okunan ayarlar. Gizli anahtarlar yalnızca burada, sunucuda okunur."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

API_VERSION = "0.1.0"
MAX_TEXT_LENGTH = 500  # güvenlik ilkesi: serbest metin ≤ 500 karakter


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    anthropic_api_key: str | None = None
    anthropic_model: str = "claude-sonnet-5-5"
    # Ücretsiz seçenek: Google Gemini. Yalnızca anthropic_api_key boşsa kullanılır (app/llm_client.py).
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-3.5-flash-lite"
    supabase_url: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None
    trust_proxy_headers: bool = False

    rate_limit_per_minute: int = 10
    cache_ttl_seconds: int = 600  # aynı istek için 10 dk önbellek
    cache_max_items: int = 1000
    # Toplam 10 sn sınırının içinde kalmak için LLM'e verilen süre (iki deneme dahil).
    llm_budget_seconds: float = 8.0
    # Supabase'e (katalog) her istek için bekleme süresi. 1,5 sn mobil internette (telefonun erişim noktası)
    # yetmiyordu → ReadTimeout. 4 sn, "öneri < 6 sn" hedefinin içinde kalır. .env'de CATALOG_TIMEOUT_SECONDS ile değişir.
    catalog_timeout_seconds: float = 4.0
    # Faz 8: izinli canlı veri kaynaklarının yapılandırması (repoya girmez; örnek: sources.example.json)
    sources_file: str = "sources.json"
    # Faz 9: Expo Push erişim belirteci (isteğe bağlı; Expo hesabında "push güvenliği" açıksa gerekir)
    expo_access_token: str | None = None


@lru_cache
def get_settings() -> Settings:
    return Settings()


def supabase_headers(key: str) -> dict[str, str]:
    """Supabase'e sunucu anahtarıyla istek başlıkları.

    Eski anahtarlar JWT'dir ("eyJ..."), `Authorization: Bearer` ile de gönderilir.
    Yeni gizli anahtarlar ("sb_secret_...") JWT değildir; yalnızca `apikey` başlığında gider,
    Bearer olarak gönderilirse Supabase isteği "geçersiz JWT" diye reddedebilir.
    """
    if key.count(".") == 2:
        return {"apikey": key, "Authorization": f"Bearer {key}"}
    return {"apikey": key}
