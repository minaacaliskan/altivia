"""Katalogdaki her ürünün genel F/P puanını hesaplar ve `products.fp_score` / `fp_partial` sütunlarına yazar.

Neden: Arama, katalog, ürün detayı ve karşılaştırma ekranları F/P puanını gösterir ve "F/P'ye göre sırala"
seçeneği vardır. Puan, öneri motorundaki formülün aynısıyla (app/recommend/scoring.py · catalog_scores)
sunucuda hesaplanır; mobil uygulama puan uydurmaz, veritabanındaki değeri gösterir.

Fiyatlar değişince puan da değişir (fiyat verimliliği). Bu yüzden fiyat güncellemesinden sonra çalıştırılır
(Faz 8: scripts.update_prices fiyat yazınca bunu otomatik çalıştırır). Kullanıcı isteği sırasında ÇALIŞMAZ.

Çalıştırma (api/):  python -m scripts.score_products          # veritabanına yazar
                    python -m scripts.score_products --sql    # yazmaz; SQL Editor'e yapıştırılacak SQL üretir
Gerekli: api/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY. Ek kütüphane gerekmez.
"""

import argparse
import logging
import sys
from typing import Any

import httpx

from app.config import Settings, get_settings, supabase_headers
from app.recommend.catalog import split_rows
from app.recommend.scoring import catalog_scores

log = logging.getLogger("altivia.score")

# recommend_candidates RPC'si kategori başına en çok 100 ürün döndürür; daha büyük kataloglarda
# (Faz 8) sayfalama eklenecek.
MAX_PER_CATEGORY = 100


def scores_from_rows(rows: list[dict[str, Any]]) -> dict[str, tuple[float | None, bool]]:
    _, candidates = split_rows(rows, None)
    return catalog_scores(candidates)


def to_sql(scores: dict[str, tuple[float | None, bool]], names: dict[str, str] | None = None) -> str:
    lines = []
    for pid, (fp, partial) in sorted(scores.items(), key=lambda kv: (names or {}).get(kv[0], kv[0])):
        value = "null" if fp is None else f"{fp:.1f}"
        comment = f"  -- {names[pid]}" if names and pid in names else ""
        lines.append(
            f"update public.products set fp_score = {value}, fp_partial = {str(partial).lower()} "
            f"where id = '{pid}';{comment}"
        )
    return "\n".join(lines)


class SupabaseScoreStore:
    def __init__(self, settings: Settings):
        if not (settings.supabase_url and settings.supabase_service_role_key):
            raise SystemExit("api/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY olmalı.")
        self._base = settings.supabase_url.rstrip("/") + "/rest/v1"
        self._client = httpx.Client(
            timeout=30, headers=supabase_headers(settings.supabase_service_role_key)
        )

    def rows(self) -> list[dict[str, Any]]:
        res = self._client.get(f"{self._base}/categories", params={"select": "id"})
        res.raise_for_status()
        out: list[dict[str, Any]] = []
        for cat in res.json():
            r = self._client.post(
                f"{self._base}/rpc/recommend_candidates",
                json={"p_category": cat["id"], "p_limit": MAX_PER_CATEGORY},
            )
            r.raise_for_status()
            out += r.json()
        return out

    def save(self, product_id: str, fp: float | None, partial: bool) -> None:
        r = self._client.patch(
            f"{self._base}/products",
            params={"id": f"eq.{product_id}"},
            json={"fp_score": fp, "fp_partial": partial},
            headers={"Prefer": "return=minimal"},
        )
        r.raise_for_status()


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description="Genel F/P puanlarını hesaplar.")
    parser.add_argument("--sql", action="store_true", help="veritabanına yazma, SQL yazdır")
    args = parser.parse_args(argv)
    store = SupabaseScoreStore(get_settings())
    rows = store.rows()
    scores = scores_from_rows(rows)
    if args.sql:
        print(to_sql(scores, {str(r["id"]): r["model_name"] for r in rows}))
        return 0
    for pid, (fp, partial) in scores.items():
        store.save(pid, fp, partial)
    log.info("Bitti: %d ürünün F/P puanı yazıldı.", len(scores))
    return 0


if __name__ == "__main__":
    sys.exit(main())
