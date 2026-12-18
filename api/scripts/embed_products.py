"""Ürün embedding'lerini üretir ve `products.embedding` sütununa yazar (arka plan işi).

Neden: "iPhone 15'e benzer" gibi isteklerde benzer ürünleri bulmak için her ürünün metnini 384 sayılık bir
vektöre çeviriyoruz (model: intfloat/multilingual-e5-small, Türkçe dahil çok dilli). Veritabanı bu vektörlerle
HNSW indeksi üzerinden hızlıca en yakın ürünleri bulur (`recommend_candidates`).

Kullanıcı isteği sırasında ÇALIŞMAZ (yavaş olurdu); ürün eklenince/değişince elle ya da zamanlanmış olarak çalıştırılır.

Kurulum (bir kez):   pip install -r requirements-jobs.txt
Çalıştırma (api/):   python -m scripts.embed_products            # yalnızca embedding'i olmayan ürünler
                     python -m scripts.embed_products --all      # hepsini yeniden üret
İlk çalıştırmada model (~120 MB) huggingface.co'dan indirilir ve `.model-cache/` klasörüne kaydedilir.

Gerekli ortam değişkenleri (api/.env): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (yalnızca sunucuda/bilgisayarında!).
"""

import argparse
import logging
import sys
from collections.abc import Callable, Iterable
from pathlib import Path
from typing import Any, Protocol

import httpx

from app.config import Settings, get_settings

log = logging.getLogger("altivia.embed")

MODEL_NAME = "intfloat/multilingual-e5-small"
DIM = 384
BATCH = 32
CACHE_DIR = Path(__file__).resolve().parents[1] / ".model-cache"

CATEGORY_NAMES = {
    "laptop": "laptop dizüstü bilgisayar",
    "telefon": "akıllı telefon",
    "kulaklik": "kulaklık",
    "televizyon": "televizyon",
    "ev-aleti": "küçük ev aleti",
}


def product_text(row: dict[str, Any]) -> str:
    """Embedding'e giren metin: kategori + marka + model + özellikler + kısa açıklama.

    e5 modelleri belge metninin başında "passage: " ister (modelin kendi kullanım kuralı).
    Fiyat girmez: fiyat sık değişir ve benzerlikte ayrıca hesaba katılır.
    """
    parts = [
        CATEGORY_NAMES.get(row.get("category_id") or "", row.get("category_id") or ""),
        row.get("brand") or "",
        row.get("model_name") or "",
        row.get("variant") or "",
    ]
    specs = row.get("specs") or {}
    parts += [f"{k}: {v}" for k, v in specs.items() if isinstance(v, (str, int, float))]
    if row.get("summary"):
        parts.append(str(row["summary"]))
    text = " · ".join(p.strip() for p in parts if str(p).strip())
    return "passage: " + text[:1000]


def to_pgvector(values: Iterable[float]) -> str:
    """pgvector'ün metin biçimi: "[0.1,0.2,...]" (PostgREST bu biçimi kabul eder)."""
    vec = [float(v) for v in values]
    if len(vec) != DIM:
        raise ValueError(f"vektör boyutu {len(vec)}, beklenen {DIM}")
    return "[" + ",".join(f"{v:.6f}" for v in vec) + "]"


class Store(Protocol):
    def fetch(self, only_missing: bool) -> list[dict[str, Any]]: ...
    def save(self, product_id: str, vector: str) -> None: ...


class SupabaseStore:
    """PostgREST üzerinden okur/yazar (service anahtarıyla; RLS katalogda yazmayı yalnızca sunucuya açar)."""

    def __init__(self, settings: Settings):
        if not (settings.supabase_url and settings.supabase_service_role_key):
            raise SystemExit("api/.env içinde SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY olmalı.")
        key = settings.supabase_service_role_key
        self._base = settings.supabase_url.rstrip("/") + "/rest/v1/products"
        self._client = httpx.Client(
            timeout=30, headers={"apikey": key, "Authorization": f"Bearer {key}"}
        )

    def fetch(self, only_missing: bool) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        page = 1000
        offset = 0
        while True:
            params = {
                "select": "id,category_id,brand,model_name,variant,summary,specs",
                "order": "id",
                "limit": str(page),
                "offset": str(offset),
            }
            if only_missing:
                params["embedding"] = "is.null"
            response = self._client.get(self._base, params=params)
            response.raise_for_status()
            batch = response.json()
            rows += batch
            if len(batch) < page:
                return rows
            offset += page

    def save(self, product_id: str, vector: str) -> None:
        response = self._client.patch(
            self._base,
            params={"id": f"eq.{product_id}"},
            json={"embedding": vector},
            headers={"Prefer": "return=minimal"},
        )
        response.raise_for_status()


def load_model() -> Callable[[list[str]], list[list[float]]]:
    """fastembed modelini yükler. multilingual-e5-small fastembed listesinde hazır olmadığı için
    Hugging Face'teki resmî ONNX dosyasıyla "özel model" olarak tanıtılır."""
    from fastembed import TextEmbedding
    from fastembed.common.model_description import ModelSource, PoolingType

    try:
        TextEmbedding.add_custom_model(
            model=MODEL_NAME,
            pooling=PoolingType.MEAN,  # e5 modelleri ortalama havuzlama kullanır
            normalization=True,  # kosinüs benzerliği için birim vektör
            sources=ModelSource(hf=MODEL_NAME),
            dim=DIM,
            model_file="onnx/model.onnx",
        )
    except ValueError:
        pass  # aynı süreçte ikinci kez tanıtılırsa
    model = TextEmbedding(MODEL_NAME, cache_dir=str(CACHE_DIR))
    return lambda texts: [list(v) for v in model.embed(texts, batch_size=BATCH)]


def run(store: Store, embed: Callable[[list[str]], list[list[float]]], only_missing: bool) -> int:
    rows = store.fetch(only_missing)
    if not rows:
        log.info("Embedding'i eksik ürün yok.")
        return 0
    done = 0
    for start in range(0, len(rows), BATCH):
        chunk = rows[start : start + BATCH]
        vectors = embed([product_text(r) for r in chunk])
        if len(vectors) != len(chunk):
            raise RuntimeError("model beklenen sayıda vektör döndürmedi")
        for row, vec in zip(chunk, vectors):
            store.save(str(row["id"]), to_pgvector(vec))
            done += 1
        log.info("%d / %d ürün tamam", done, len(rows))
    return done


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    parser = argparse.ArgumentParser(description="Ürün embedding'lerini üretir.")
    parser.add_argument("--all", action="store_true", help="tüm ürünleri yeniden üret")
    args = parser.parse_args(argv)
    store = SupabaseStore(get_settings())
    count = run(store, load_model(), only_missing=not args.all)
    log.info("Bitti: %d ürünün embedding'i yazıldı.", count)
    return 0


if __name__ == "__main__":
    sys.exit(main())
