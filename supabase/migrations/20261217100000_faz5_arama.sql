-- Faz 5 · Ürün arama: yazarken arama (ön ek eşleşmesi), satıcı bağlantısı, ad sıralaması ve marka listesi.
-- Tüm girdiler RPC parametresidir (SQL birleştirme yok → SQL enjeksiyonu yok); security invoker → RLS geçerli.
-- Not: F/P puanı veritabanında Faz 7'de oluşacak; o zamana kadar sıralama fiyat ve ada göredir.

drop function if exists public.search_products(text, text, numeric, numeric, text, text, int);

create function public.search_products(
  q          text    default null,
  p_category text    default null,
  min_price  numeric default null,
  max_price  numeric default null,
  p_brand    text    default null,
  p_sort     text    default 'price_asc',   -- price_asc | price_desc | name
  p_page     int     default 1
)
returns table (
  id              uuid,
  category_id     text,
  brand           text,
  model_name      text,
  variant         text,
  summary         text,
  image_url       text,
  is_demo         boolean,
  best_price      numeric,
  best_currency   char(3),
  best_store      text,
  best_url        text,
  best_checked_at timestamptz,
  best_is_demo    boolean,
  best_is_stale   boolean
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with qry as (
    -- "iph 14" → 'iph':* & '14':*  (her kelime ön ek olarak aranır; özel karakterler ayıklanır, en çok 8 kelime)
    select case
      when coalesce(trim(q), '') = '' then null
      else to_tsquery('simple', (
        select string_agg(w || ':*', ' & ')
        from (
          select w
          from regexp_split_to_table(lower(left(q, 100)), '[^[:alnum:]]+') as w
          where w <> ''
          limit 8
        ) words
      ))
    end as tsq
  )
  select p.id, p.category_id, p.brand, p.model_name, p.variant, p.summary,
         p.image_url, p.is_demo,
         b.price, b.currency, b.store_name, b.url, b.checked_at, b.is_demo, b.is_stale
  from public.products p
  cross join qry
  join lateral (
    select co.price, co.currency, co.store_name, co.url, co.checked_at, co.is_demo, co.is_stale
    from public.current_offers co
    where co.product_id = p.id
    order by co.price asc
    limit 1
  ) b on true
  where (qry.tsq is null or p.search_text @@ qry.tsq)
    and (p_category is null or p.category_id = p_category)
    and (p_brand is null or p.brand = p_brand)
    and (min_price is null or b.price >= min_price)
    and (max_price is null or b.price <= max_price)
  order by
    case when p_sort = 'price_asc'  then b.price end asc,
    case when p_sort = 'price_desc' then b.price end desc,
    case when p_sort = 'name'       then p.model_name end asc,
    p.created_at desc, p.id
  limit 20 offset (greatest(p_page, 1) - 1) * 20;
$$;

grant execute on function public.search_products(text, text, numeric, numeric, text, text, int)
  to anon, authenticated;

-- Filtre penceresindeki marka listesi (yalnızca fiyatı olan ürünlerin markaları).
create function public.list_brands(p_category text default null)
returns table (brand text)
language sql
stable
security invoker
set search_path = public
as $$
  select distinct p.brand
  from public.products p
  where (p_category is null or p.category_id = p_category)
    and exists (select 1 from public.current_offers co where co.product_id = p.id)
  order by p.brand;
$$;

grant execute on function public.list_brands(text) to anon, authenticated;
