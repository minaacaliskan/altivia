"""İsteğe bağlı Supabase JWT doğrulaması.

- Authorization başlığı yoksa: girişsiz kullanım (IP ile tanınır).
- Başlık varsa: token doğrulanır; geçersizse 401. Kullanıcı kimliği YALNIZCA token'dan alınır.
"""

import logging
from dataclasses import dataclass
from functools import lru_cache

import jwt
from fastapi import Depends, Request
from jwt import PyJWKClient

from app.config import Settings, get_settings
from app.errors import ApiError

log = logging.getLogger("altivia.api")

_INVALID = ApiError(
    401,
    "OTURUM_GECERSIZ",
    "Oturumunun süresi dolmuş olabilir. Çıkış yapıp yeniden giriş yap.",
)


@dataclass(frozen=True)
class Identity:
    user_id: str | None  # girişsizse None
    ip: str


def client_ip(request: Request, settings: Settings) -> str:
    if settings.trust_proxy_headers:
        forwarded = request.headers.get("x-forwarded-for", "")
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    return request.client.host if request.client else "bilinmiyor"


@lru_cache
def _jwks_client(url: str) -> PyJWKClient:
    # Anahtarlar bellekte önbelleklenir; her istekte ağa çıkılmaz.
    return PyJWKClient(url, cache_keys=True, lifespan=3600, timeout=3)


def verify_token(token: str, settings: Settings) -> str:
    """Token geçerliyse kullanıcı kimliğini (`sub`) döndürür; değilse 401 fırlatır."""
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg == "HS256" and settings.supabase_jwt_secret:
            key: object = settings.supabase_jwt_secret
            algorithms = ["HS256"]
        elif alg in ("ES256", "RS256") and settings.supabase_url:
            jwks_url = settings.supabase_url.rstrip("/") + "/auth/v1/.well-known/jwks.json"
            key = _jwks_client(jwks_url).get_signing_key_from_jwt(token).key
            algorithms = [alg]
        else:
            # Doğrulayamadığımız token'a asla güvenmeyiz.
            log.warning("JWT doğrulama ayarı eksik veya desteklenmeyen algoritma")
            raise _INVALID
        claims = jwt.decode(
            token,
            key,  # type: ignore[arg-type]
            algorithms=algorithms,
            audience="authenticated",
            options={"require": ["exp", "sub"]},
        )
    except ApiError:
        raise
    except Exception as exc:  # PyJWTError, ağ hatası, bozuk token...
        log.info("JWT reddedildi: %s", type(exc).__name__)
        raise _INVALID from exc
    return str(claims["sub"])


def get_identity(request: Request, settings: Settings = Depends(get_settings)) -> Identity:
    ip = client_ip(request, settings)
    header = request.headers.get("authorization")
    if header is None:
        return Identity(user_id=None, ip=ip)
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise _INVALID
    return Identity(user_id=verify_token(token.strip(), settings), ip=ip)
