-- Faz 4 · Katalog tabloları: categories, products, stores, offers + current_offers view
-- Herkes okur; yazma yalnızca sunucu (service_role). Bkz. docs/analiz/04-veri-modeli.md

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------- categories
create table public.categories (
  id          text primary key,
  name        text not null,
  spec_schema jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------------ products
-- Bir satır = bir varyant. Bilinmeyen özellik specs'e yazılmaz (uydurma yok).
create table public.products (
  id          uuid primary key default gen_random_uuid(),
  category_id text not null references public.categories (id),
  brand       text not null,
  model_name  text not null,
  model_code  text,
  variant     text,
  gtin        text unique,
  summary     text,
  specs       jsonb not null default '{}'::jsonb,
  image_url   text,
  embedding   extensions.vector(384),
  search_text tsvector generated always as (
    to_tsvector('simple', brand || ' ' || model_name || ' ' || coalesce(variant, ''))
  ) stored,
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index products_category_id_idx on public.products (category_id);
create index products_search_text_idx on public.products using gin (search_text);
create index products_embedding_idx on public.products
  using hnsw (embedding extensions.vector_cosine_ops);

-- -------------------------------------------------------------------- stores
create table public.stores (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  domain      text not null unique,
  source_type text not null check (source_type in ('api', 'affiliate', 'feed', 'demo')),
  logo_url    text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- -------------------------------------------------------------------- offers
-- Ekleme-yalnızca fiyat geçmişi: her kontrol yeni satır ekler, eski satır silinmez.
create table public.offers (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  store_id   uuid not null references public.stores (id),
  price      numeric(12, 2) not null check (price > 0),
  currency   char(3) not null default 'TRY',
  url        text not null,
  checked_at timestamptz not null,
  source     text not null,
  is_demo    boolean not null default false,
  in_stock   boolean,
  created_at timestamptz not null default now()
);

create index offers_product_store_checked_idx
  on public.offers (product_id, store_id, checked_at desc);
create index offers_product_checked_idx
  on public.offers (product_id, checked_at desc);

-- Güvenlik: satıcı linki yalnızca mağazanın izinli alan adına gidebilir (FR-15).
create function public.offers_check_url()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  store_domain text;
begin
  select s.domain into store_domain from public.stores s where s.id = new.store_id;
  if new.url !~ '^https://' or split_part(split_part(new.url, '//', 2), '/', 1) <> store_domain then
    raise exception 'offers.url, mağazanın alan adıyla (%) eşleşmeli', store_domain;
  end if;
  return new;
end;
$$;

create trigger offers_check_url_trg
  before insert or update on public.offers
  for each row execute function public.offers_check_url();

-- ------------------------------------------------------------- current_offers
-- Her (ürün, mağaza) için en son kayıt; pasif mağazalar görünmez. 7 günden eski = is_stale.
create view public.current_offers
with (security_invoker = true) as
select distinct on (o.product_id, o.store_id)
  o.id, o.product_id, o.store_id, s.name as store_name,
  o.price, o.currency, o.url, o.checked_at, o.source, o.is_demo, o.in_stock,
  (o.checked_at < now() - interval '7 days') as is_stale
from public.offers o
join public.stores s on s.id = o.store_id and s.is_active
order by o.product_id, o.store_id, o.checked_at desc;
