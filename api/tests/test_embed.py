"""Embedding betiği: metin kurulumu, pgvector biçimi ve akış (gerçek model ve veritabanı olmadan)."""

import pytest

from scripts.embed_products import DIM, product_text, run, to_pgvector
from tests.seed_catalog import seed_rows


class FakeStore:
    def __init__(self, rows):
        self.rows = rows
        self.saved = {}

    def fetch(self, only_missing):
        return [r for r in self.rows if not only_missing or r["id"] not in self.saved]

    def save(self, product_id, vector):
        self.saved[product_id] = vector


def fake_embed(texts):
    return [[(len(t) % 7) / 10] * DIM for t in texts]


def test_product_text_has_passage_prefix_and_specs():
    row = next(r for r in seed_rows() if r["model_name"] == "Lima X5")
    text = product_text(row)
    assert text.startswith("passage: akıllı telefon")
    assert "İşlemci: Dimensity 7300" in text and "Kamera: 50 MP" in text
    assert "12750" not in text  # fiyat girmez


def test_pgvector_format():
    v = to_pgvector([0.5] * DIM)
    assert v.startswith("[0.500000,") and v.endswith("]") and v.count(",") == DIM - 1
    with pytest.raises(ValueError):
        to_pgvector([0.1, 0.2])


def test_run_writes_all_then_nothing_missing():
    store = FakeStore(seed_rows())
    assert run(store, fake_embed, only_missing=True) == len(store.rows)
    assert run(store, fake_embed, only_missing=True) == 0
    assert run(store, fake_embed, only_missing=False) == len(store.rows)


def test_run_rejects_wrong_vector_count():
    store = FakeStore(seed_rows()[:3])
    with pytest.raises(RuntimeError):
        run(store, lambda texts: [[0.1] * DIM], only_missing=True)
