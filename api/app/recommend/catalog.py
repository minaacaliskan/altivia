"""Öneri adaylarını veritabanından çeker (`recommend_candidates` RPC, tek sorgu).

Ürün adı, fiyat, satıcı ve özelliklerin TEK kaynağı burasıdır: öneri kartındaki her bilgi bu satırlardan gelir.
Veritabanına ulaşılamazsa `CatalogUnavailable` fırlatılır → API 503 döner (uydurma sonuç yok).
"""

import logging
from typing import Any, Protocol

import httpx

from app.config import Settings
from app.recommend.scoring import Candidate, Offer

log = logging.getLogger("altivia.api")


class CatalogUnavailable(Exception):
    pass


class RecommendCatalog(Protocol):
    async def candidates(
        self,
        category: str | None,
        budget_min: float | None,
        budget_max: float | None,
        reference_id: str | None,
    ) -> tuple[Candidate | None, list[Candidate]]:
        """(referans ürün ya da None, bütçeye uyan adaylar)."""
        ...


def row_to_candidate(row: dict[str, Any]) -> Candidate | None:
    """Beklenen biçimde olmayan satır atlanır (eksik fiyat → öneri yok)."""
    try:
        specs = row.get("specs") or {}
        return Candidate(
            id=str(row["id"]),
            category_id=str(row["category_id"]),
            brand=str(row["brand"]),
            model_name=str(row["model_name"]),
            variant=row.get("variant"),
            summary=row.get("summary"),
            image_url=row.get("image_url"),
            is_demo=bool(row["is_demo"]),
            specs={str(k): str(v) for k, v in specs.items() if isinstance(v, (str, int, float))},
            offer=Offer(
                store_name=str(row["best_store"]),
                price=float(row["best_price"]),
                currency=str(row.get("best_currency") or "TRY").strip(),
                url=str(row["best_url"]),
                checked_at=str(row["best_checked_at"]),
                is_stale=bool(row["best_is_stale"]),
                source=str(row["best_source"]),
                is_demo=bool(row["best_is_demo"]),
            ),
            vector_similarity=(
                float(row["vector_similarity"]) if row.get("vector_similarity") is not None else None
            ),
        )
    except (KeyError, TypeError, ValueError):
        log.warning("öneri adayı satırı beklenen biçimde değil; atlandı")
        return None


def split_rows(
    rows: list[dict[str, Any]], reference_id: str | None
) -> tuple[Candidate | None, list[Candidate]]:
    reference: Candidate | None = None
    out: list[Candidate] = []
    for row in rows:
        cand = row_to_candidate(row)
        if cand is None:
            continue
        if reference_id and (row.get("is_reference") or cand.id == reference_id):
            reference = cand
        else:
            out.append(cand)
    return reference, out


class SupabaseRecommendCatalog:
    def __init__(self, settings: Settings):
        self._settings = settings

    async def candidates(self, category, budget_min, budget_max, reference_id):
        if not (self._settings.supabase_url and self._settings.supabase_service_role_key):
            raise CatalogUnavailable("Supabase ayarları eksik")
        key = self._settings.supabase_service_role_key
        payload = {
            "p_category": category,
            "p_min_price": budget_min,
            "p_max_price": budget_max,
            "p_ref": reference_id,
            "p_limit": 60,
        }
        try:
            async with httpx.AsyncClient(timeout=self._settings.catalog_timeout_seconds) as client:
                response = await client.post(
                    f"{self._settings.supabase_url.rstrip('/')}/rest/v1/rpc/recommend_candidates",
                    json=payload,
                    headers={"apikey": key, "Authorization": f"Bearer {key}"},
                )
            response.raise_for_status()
            rows = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            log.warning("öneri adayları alınamadı: %s", type(exc).__name__)
            raise CatalogUnavailable(type(exc).__name__) from exc
        if not isinstance(rows, list):
            raise CatalogUnavailable("beklenmeyen cevap")
        return split_rows(rows, reference_id)


class StaticRecommendCatalog:
    """Testler için: verilen satırlar üzerinde RPC'nin süzmesini taklit eder."""

    def __init__(self, rows: list[dict[str, Any]]):
        self.rows = rows
        self.calls = 0

    async def candidates(self, category, budget_min, budget_max, reference_id):
        self.calls += 1
        ref_row = next((r for r in self.rows if r["id"] == reference_id), None)
        cat = category or (ref_row["category_id"] if ref_row else None)
        selected = []
        for r in self.rows:
            if r["category_id"] != cat:
                continue
            price = float(r["best_price"])
            is_ref = r["id"] == reference_id
            if not is_ref and budget_min is not None and price < budget_min:
                continue
            if not is_ref and budget_max is not None and price > budget_max:
                continue
            selected.append({**r, "is_reference": is_ref})
        selected.sort(key=lambda r: (not r["is_reference"], float(r["best_price"])))
        return split_rows(selected, reference_id)
