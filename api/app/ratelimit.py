"""Basit, bellek içi hız sınırı: dakikada N istek (girişli: kullanıcı, girişsiz: IP başına).

Tek sunucu süreci için yeterlidir. Birden çok süreç/sunucu olursa ortak bir depo (ör. Redis) gerekir.
"""

import math
import threading
import time
from collections import deque
from collections.abc import Callable

from fastapi import Depends

from app.auth import Identity, get_identity
from app.config import Settings, get_settings
from app.errors import ApiError

WINDOW_SECONDS = 60.0


class RateLimiter:
    def __init__(self, limit: int, clock: Callable[[], float] = time.monotonic):
        self.limit = limit
        self._clock = clock
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()
        self._last_cleanup = clock()

    def check(self, key: str) -> int | None:
        """İzin varsa None; limit aşıldıysa beklenecek saniyeyi döndürür."""
        now = self._clock()
        with self._lock:
            self._cleanup(now)
            hits = self._hits.setdefault(key, deque())
            while hits and now - hits[0] >= WINDOW_SECONDS:
                hits.popleft()
            if len(hits) >= self.limit:
                return max(1, math.ceil(WINDOW_SECONDS - (now - hits[0])))
            hits.append(now)
            return None

    def _cleanup(self, now: float) -> None:
        # Bellek şişmesin: dakikada bir süresi dolmuş anahtarları sil.
        if now - self._last_cleanup < WINDOW_SECONDS:
            return
        self._last_cleanup = now
        for key in [k for k, v in self._hits.items() if not v or now - v[-1] >= WINDOW_SECONDS]:
            del self._hits[key]


_limiter: RateLimiter | None = None


def get_limiter(settings: Settings = Depends(get_settings)) -> RateLimiter:
    global _limiter
    if _limiter is None or _limiter.limit != settings.rate_limit_per_minute:
        _limiter = RateLimiter(settings.rate_limit_per_minute)
    return _limiter


def enforce_rate_limit(
    identity: Identity = Depends(get_identity),
    limiter: RateLimiter = Depends(get_limiter),
) -> Identity:
    key = f"user:{identity.user_id}" if identity.user_id else f"ip:{identity.ip}"
    retry_after = limiter.check(key)
    if retry_after is not None:
        raise ApiError(
            429,
            "COK_FAZLA_ISTEK",
            f"Çok hızlı gidiyorsun. {retry_after} saniye sonra tekrar dene.",
            headers={"Retry-After": str(retry_after)},
        )
    return identity
