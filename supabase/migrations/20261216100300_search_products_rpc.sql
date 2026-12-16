-- Faz 4 · search_products: ürün + en düşük güncel fiyat + satıcı + güncellik tek sorguda (N+1 yok).
-- Yalnızca gereken sütunlar; sayfa başına 20 kayıt. security invoker → RLS geçerli.

create function public.search_products(
  q          text    default null,
  p_category text    default null,
  min_price  numeric default null,
  max_price  numeric default null,
  p_brand    text    default null,
  p_sort     text    default 'price_asc',
  p_page     int     default 1
)
returns table (
  id            uuid,
  category_id   text,
  brand         text,
  model_name    text,
  variant       text,
  summary       text,
  specs         jsonb,
  image_url     text,
  is_demo       boolean,
  best_price    numeric,
  best_currency char(3),
  best_store    text,
  best_checked_at timestamptz,
  best_is_demo  boolean,
  best_is_stale boolean
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select p.id, p.category_id, p.brand, p.model_name, p.variant, p.summary, p.specs,
         p.image_url, p.is_demo,
         b.price, b.currency, b.store_name, b.checked_at, b.is_demo, b.is_stale
  from public.products p
  join lateral (
    select co.price, co.currency, co.store_name, co.checked_at, co.is_demo, co.is_stale
    from public.current_offers co
    where co.product_id = p.id
    order by co.price asc
    limit 1
  ) b on true
  where (q is null or q = '' or p.search_text @@ websearch_to_tsquery('simple', left(q, 500)))
    and (p_category is null or p.category_id = p_category)
    and (p_brand is null or p.brand = p_brand)
    and (min_price is null or b.price >= min_price)
    and (max_price is null or b.price <= max_price)
  order by
    case when p_sort = 'price_asc'  then b.price end asc,
    case when p_sort = 'price_desc' then b.price end desc,
    p.created_at desc, p.id
  limit 20 offset (greatest(p_page, 1) - 1) * 20;
$$;

grant execute on function public.search_products(text, text, numeric, numeric, text, text, int)
  to anon, authenticated;
