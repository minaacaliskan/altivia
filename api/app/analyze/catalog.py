"""Katalogda ürün arama (yalnızca `reference_product` doğrulaması için).

LLM/kurallar model adını metin olarak bulur; ürün kimliği ve etiketi YALNIZCA veritabanından gelir.
Katalogda yoksa ya da veritabanına ulaşılamazsa None döner (uydurma yok).
"""

import logging
import re
from typing import Protocol

import httpx

from app.config import Settings
from app.schemas import ReferenceProduct

log = logging.getLogger("altivia.api")
_SAFE = re.compile(r"[^\w\s.-]", re.UNICODE)


class Catalog(Protocol):
    async def find_reference(self, name: str, category: str | None) -> ReferenceProduct | None: ...


class NullCatalog:
    async def find_reference(self, name: str, category: str | None) -> ReferenceProduct | None:
        return None


class SupabaseCatalog:
    """PostgREST üzerinden `products` tablosunda model adına göre arar (service anahtarıyla, sunucuda)."""

    def __init__(self, settings: Settings):
        self._settings = settings

    @property
    def enabled(self) -> bool:
        return bool(self._settings.supabase_url and self._settings.supabase_service_role_key)

    async def find_reference(self, name: str, category: str | None) -> ReferenceProduct | None:
        if not self.enabled:
            return None
        # PostgREST filtresini bozacak karakterleri at; boşlukları joker yap.
        words = _SAFE.sub(" ", name).split()[:4]
        if not words:
            return None
        pattern = "*" + "*".join(words) + "*"
        params = {
            "select": "id,brand,model_name,variant",
            "model_name": f"ilike.{pattern}",
            "limit": "1",
        }
        if category:
            params["category_id"] = f"eq.{category}"
        key = self._settings.supabase_service_role_key or ""
        try:
            async with httpx.AsyncClient(timeout=self._settings.catalog_timeout_seconds) as client:
                response = await client.get(
                    f"{(self._settings.supabase_url or '').rstrip('/')}/rest/v1/products",
                    params=params,
                    headers={"apikey": key, "Authorization": f"Bearer {key}"},
                )
            response.raise_for_status()
            rows = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            log.warning("katalog araması başarısız: %s", type(exc).__name__)
            return None
        if not rows:
            return None
        row = rows[0]
        label = " ".join(p for p in (row["brand"], row["model_name"], row.get("variant")) if p)
        return ReferenceProduct(product_id=str(row["id"]), label=label[:120])
