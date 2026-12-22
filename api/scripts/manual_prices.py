"""Elle yazılmış gerçek fiyatları veritabanına aktaracak SQL dosyasını üretir.

Neden elle: kullanılabilir izinli bir fiyat akışı bulunamadı ve mağaza sitelerinden otomatik veri çekilmez
(docs/analiz/08-veri-kaynaklari.md). Fiyatı bir kişi mağazanın sayfasında görür ve data/gercek_fiyatlar.csv
dosyasına yazar. Betik internete ve veritabanına BAĞLANMAZ; yalnızca SQL yazar.

Çalıştırma (api/):  python -m scripts.manual_prices            # ../supabase/gercek_fiyatlar.sql üretir
Sonra: SQL'i Supabase SQL Editor'de çalıştır, ardından  python -m scripts.score_products
"""

import csv
import json
import re
import sys
import uuid
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
PRODUCTS = ROOT / "data" / "gercek_urunler.json"
PRICES = ROOT / "data" / "gercek_fiyatlar.csv"
MIGRATION = ROOT.parent / "supabase" / "migrations" / "20261222100000_faz10_elle_fiyat.sql"
OUTPUT = ROOT.parent / "supabase" / "gercek_fiyatlar.sql"

NAMESPACE = uuid.UUID("5a1c7b52-6c0e-4c55-9d6f-0a1b2c3d4e5f")  # aynı ürün her zaman aynı kimliği alır
STALE_DAYS = 3  # elle yazılan fiyat 3 günden sonra "Eski fiyat" görünür
MIN_PRICE, MAX_PRICE = Decimal(1000), Decimal(500000)
# Fiyat mağazanın kendi sayfasından alınır; karşılaştırma siteleri kaynak olamaz.
NOT_A_STORE = ("akakce.com", "cimri.com", "epey.com", "google.com")


class RowError(ValueError):
    pass


@dataclass(frozen=True)
class Price:
    code: str
    store: str
    url: str
    domain: str
    price: Decimal
    checked_on: date


def parse_price(text: str) -> Decimal:
    """'24.999 TL', '24.999,90', '24999' → sayı. Belirsizse hata (tahmin yok)."""
    t = re.sub(r"(?i)\s|tl|₺", "", text)
    if re.fullmatch(r"\d{1,3}(\.\d{3})+(,\d{1,2})?", t):
        t = t.replace(".", "").replace(",", ".")
    elif re.fullmatch(r"\d+,\d{1,2}", t):
        t = t.replace(",", ".")
    elif not re.fullmatch(r"\d+(\.\d{1,2})?", t):
        raise RowError(f"fiyat anlaşılmadı: {text!r}")
    try:
        value = Decimal(t)
    except InvalidOperation:
        raise RowError(f"fiyat anlaşılmadı: {text!r}") from None
    if not MIN_PRICE <= value <= MAX_PRICE:
        raise RowError(f"fiyat beklenen aralıkta değil: {text!r}")
    return value


def parse_date(text: str, today: date) -> date:
    t = text.strip()
    m = re.fullmatch(r"(\d{1,2})[./](\d{1,2})[./](\d{4})", t)
    try:
        value = date(int(m[3]), int(m[2]), int(m[1])) if m else date.fromisoformat(t)
    except ValueError:
        raise RowError(f"tarih anlaşılmadı: {text!r} (ör. 22.12.2026)") from None
    if value > today:
        raise RowError(f"tarih gelecekte: {text!r}")
    return value


def parse_url(text: str) -> tuple[str, str]:
    url = text.strip()
    parts = urlsplit(url)
    host = parts.netloc.lower()
    if parts.scheme != "https" or not re.fullmatch(r"[a-z0-9-]+(\.[a-z0-9-]+)+", host) or re.search(r"\s", url):
        raise RowError(f"link https:// ile başlayan bir mağaza sayfası olmalı: {text!r}")
    if any(host == d or host.endswith("." + d) for d in NOT_A_STORE):
        raise RowError(f"karşılaştırma sitesi değil, mağazanın kendi linki gerekli: {host}")
    # Reklam/izleme parametreleri saklanmaz.
    return f"https://{host}{parts.path}", host


def read_prices(path: Path, codes: set[str], today: date) -> tuple[list[Price], list[str]]:
    prices: list[Price] = []
    errors: list[str] = []
    with path.open(encoding="utf-8-sig", newline="") as f:
        for n, row in enumerate(csv.DictReader(f), start=2):
            values = {k: (v or "").strip() for k, v in row.items() if k}
            if not values.get("fiyat"):
                continue  # henüz doldurulmamış satır
            try:
                if values["kod"] not in codes:
                    raise RowError(f"bilinmeyen kod: {values['kod']!r}")
                if not values["magaza"]:
                    raise RowError("mağaza adı boş")
                url, domain = parse_url(values["link"])
                prices.append(
                    Price(values["kod"], values["magaza"], url, domain, parse_price(values["fiyat"]),
                          parse_date(values["tarih"], today))
                )  # fmt: skip
            except RowError as exc:
                errors.append(f"satır {n} ({values.get('kod')}): {exc}")
    return prices, errors


def q(value: str | None) -> str:
    return "null" if value is None else "'" + value.replace("'", "''") + "'"


def product_id(code: str) -> str:
    return str(uuid.uuid5(NAMESPACE, code))


def build_sql(products: list[dict], prices: list[Price], migration: str) -> str:
    used = {p.code for p in prices}
    out = ["-- scripts/manual_prices.py üretti. Fiyatlar mağaza sayfalarından ELLE kontrol edildi.", "begin;", migration]
    stores = {p.domain: p.store for p in prices}
    for domain, name in sorted(stores.items()):
        out.append(
            "insert into public.stores (name, domain, source_type, stale_after) values "
            f"({q(name)}, {q(domain)}, 'manual', interval '{STALE_DAYS} days') "
            "on conflict (domain) do update set name = excluded.name, stale_after = excluded.stale_after, is_active = true;"
        )
    for p in products:
        if p["code"] not in used:
            continue  # fiyatı olmayan ürün eklenmez
        out.append(
            "insert into public.products (id, category_id, brand, model_name, model_code, variant, summary, specs, is_demo) values "
            f"('{product_id(p['code'])}', {q(p['category'])}, {q(p['brand'])}, {q(p['model'])}, {q(p.get('model_code'))}, "
            f"{q(p['variant'])}, {q(p['summary'])}, {q(json.dumps(p['specs'], ensure_ascii=False))}::jsonb, false) "
            "on conflict (id) do update set brand = excluded.brand, model_name = excluded.model_name, "
            "model_code = excluded.model_code, variant = excluded.variant, summary = excluded.summary, "
            "specs = excluded.specs, updated_at = now();"
        )
    for o in prices:
        pid = product_id(o.code)
        store = f"(select id from public.stores where domain = {q(o.domain)})"
        # Saat bilinmediği için öğlen yazılır; bugün öğleden önceyse "şimdi" (gelecek zaman olmasın).
        checked = f"least(now(), timestamptz '{o.checked_on.isoformat()} 12:00+03')"
        out.append(
            "insert into public.offers (product_id, store_id, price, currency, url, checked_at, source, is_demo) "
            f"select '{pid}', {store}, {o.price}, 'TRY', {q(o.url)}, {checked}, 'manual', false "
            f"where not exists (select 1 from public.offers where product_id = '{pid}' and store_id = {store} "
            f"and price = {o.price} and (checked_at at time zone 'Europe/Istanbul')::date = date '{o.checked_on.isoformat()}');"
        )
    out.append("-- Demo mağazaları gizle: demo ürünler uygulamada görünmez, veriler silinmez.")
    out.append("-- Geri almak için: update public.stores set is_active = true where source_type = 'demo';")
    out.append("update public.stores set is_active = false where source_type = 'demo';")
    out.append("commit;")
    return "\n".join(out) + "\n"


def main() -> int:
    products = json.loads(PRODUCTS.read_text(encoding="utf-8"))["products"]
    if not PRICES.exists():
        print(f"{PRICES.name} yok: önce fiyatları yaz.")
        return 1
    today = date.today()
    prices, errors = read_prices(PRICES, {p["code"] for p in products}, today)
    if errors:
        print("Düzeltilmesi gereken satırlar:\n  " + "\n  ".join(errors))
        return 1
    if not prices:
        print("Doldurulmuş fiyat yok; SQL üretilmedi.")
        return 1
    OUTPUT.write_text(build_sql(products, prices, MIGRATION.read_text(encoding="utf-8")), encoding="utf-8")
    print(f"{len({p.code for p in prices})} ürün, {len(prices)} fiyat → supabase/{OUTPUT.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
