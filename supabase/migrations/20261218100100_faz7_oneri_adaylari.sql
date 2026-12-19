-- Faz 7 · Öneri adayları: ürün + özellikler + en düşük güncel fiyat + (varsa) referans ürüne vektör benzerliği.
-- Tek sorgu (N+1 yok). Tüm girdiler parametre (SQL birleştirme yok). security invoker → RLS geçerli.
--
-- p_ref verilirse referans ürün de sonuçta döner (is_reference = true), bütçe filtresine takılmaz;
-- "daha ucuz alternatif" süzmesi API'de yapılır. Vektör benzerliği yalnızca iki üründe de embedding
-- varsa hesaplanır (yoksa null). Embedding'ler arka plan işiyle üretilir (api/scripts/embed_products.py).

-- Vektör araması için: benzerlik sorgusunda HNSW indeksi kullanılsın diye en yakın adaylar
-- ayrı bir CTE'de "order by mesafe limit" kalıbıyla seçilir.
create or replace function public.recommend_candidates(
  p_category  text    default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_ref       uuid    default null,
  p_limit     int     default 60
)
returns table (
  id                uuid,
  category_id       text,
  brand             text,
  model_name        text,
  variant           text,
  summary           text,
  image_url         text,
  is_demo           boolean,
  specs             jsonb,
  best_price        numeric,
  best_currency     char(3),
  best_store        text,
  best_url          text,
  best_checked_at   timestamptz,
  best_is_demo      boolean,
  best_is_stale     boolean,
  best_source       text,
  vector_similarity double precision,
  is_reference      boolean
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with ref as (
    select p.id, p.embedding, p.category_id from public.products p where p.id = p_ref
  ),
  cat as (
    -- Kategori verilmediyse referans ürünün kategorisi kullanılır.
    select coalesce(p_category, (select r.category_id from ref r)) as id
  ),
  nearest as (
    -- HNSW indeksli en yakın 100 ürün (referansın embedding'i yoksa boş kalır)
    select p.id, 1 - (p.embedding <=> r.embedding) as sim
    from public.products p, ref r
    where r.embedding is not null and p.embedding is not null
      and p.category_id = (select id from cat)
    order by p.embedding <=> r.embedding
    limit 100
  )
  select p.id, p.category_id, p.brand, p.model_name, p.variant, p.summary, p.image_url, p.is_demo,
         p.specs,
         b.price, b.currency, b.store_name, b.url, b.checked_at, b.is_demo, b.is_stale, b.source,
         n.sim,
         coalesce(p.id = p_ref, false) as is_reference
  from public.products p
  join lateral (
    select co.price, co.currency, co.store_name, co.url, co.checked_at, co.is_demo, co.is_stale, co.source
    from public.current_offers co
    where co.product_id = p.id and co.in_stock is not false
    order by co.price asc
    limit 1
  ) b on true
  left join nearest n on n.id = p.id
  where p.category_id = (select id from cat)
    and (
      p.id = p_ref
      or ((p_min_price is null or b.price >= p_min_price)
          and (p_max_price is null or b.price <= p_max_price))
    )
  order by coalesce(p.id = p_ref, false) desc, b.price asc
  limit least(greatest(p_limit, 1), 100);
$$;

grant execute on function public.recommend_candidates(text, numeric, numeric, uuid, int)
  to anon, authenticated, service_role;
