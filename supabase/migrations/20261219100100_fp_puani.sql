-- Faz 7 kapanışı · Genel F/P puanı veritabanında: arama/katalog/karşılaştırma ve "F/P'ye göre sırala".
-- Neden: Faz 5'te "F/P sıralaması puan Faz 7'de oluşunca eklenecek" diye bırakılmıştı. Mobil uygulama o zamana kadar
-- prototipteki elle yazılmış puanları gösteriyordu; artık puan formülle sunucuda hesaplanır (api/scripts/score_products.py,
-- formül: docs/analiz/07-oneri-puani.md §7).
-- fp_score: 0–10 (tek ondalık) veya null (özellik bilgisi yok → puan verilmez); fp_partial: eksik bilgiyle hesaplandı.
-- Tekrar çalıştırılabilir (if not exists / drop if exists).

alter table public.products
  add column if not exists fp_score   numeric(3,1) check (fp_score between 0 and 10),
  add column if not exists fp_partial boolean not null default false;

-- Sıralama için indeks (F/P'ye göre sıralı arama)
create index if not exists products_fp_score_idx on public.products (fp_score desc nulls last);

-- Sunucu (puanlama betiği) yalnızca bu iki sütunu yazar.
grant update (fp_score, fp_partial) on public.products to service_role;

drop function if exists public.search_products(text, text, numeric, numeric, text, text, int);

create function public.search_products(
  q          text    default null,
  p_category text    default null,
  min_price  numeric default null,
  max_price  numeric default null,
  p_brand    text    default null,
  p_sort     text    default 'price_asc',   -- price_asc | price_desc | name | fp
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
  best_is_stale   boolean,
  fp_score        numeric,
  fp_partial      boolean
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
         b.price, b.currency, b.store_name, b.url, b.checked_at, b.is_demo, b.is_stale,
         p.fp_score, p.fp_partial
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
    -- F/P: puanı olmayan ürünler (ör. küçük ev aletleri) en sonda; eşit puanda ucuz olan önde
    case when p_sort = 'fp'         then p.fp_score end desc nulls last,
    case when p_sort = 'fp'         then b.price end asc,
    p.created_at desc, p.id
  limit 20 offset (greatest(p_page, 1) - 1) * 20;
$$;

grant execute on function public.search_products(text, text, numeric, numeric, text, text, int)
  to anon, authenticated, service_role;

-- Demo ürünlerin puanları (betiğin demo katalog için ürettiği değerler; gerçek veride betik çalıştırılır).
update public.products set fp_score = null, fp_partial = true where is_demo and id = 'e6e40239-90bb-482f-a82c-eca611e4e3ed';  -- AirFry 5
update public.products set fp_score = 6.6, fp_partial = false where is_demo and id = 'f918157b-3676-47c1-a924-c41bbc041b1e';  -- Arda Yaratıcı 16
update public.products set fp_score = 1.8, fp_partial = true where is_demo and id = '53710da9-9aa8-43dc-a4a0-ea443132bdba';  -- Bant Fit
update public.products set fp_score = 4.5, fp_partial = true where is_demo and id = 'ff952c12-9815-481d-ada5-9458b3594523';  -- Basic BT
update public.products set fp_score = null, fp_partial = true where is_demo and id = '0529e150-5ca5-411f-a92b-7c44aef5c9cd';  -- Blend Pro
update public.products set fp_score = 6.2, fp_partial = true where is_demo and id = '7ba49a95-5aee-4e7f-afb8-d3f70b28ee21';  -- Bora Max
update public.products set fp_score = null, fp_partial = true where is_demo and id = '1f156afd-109c-4f8f-ad29-af2142d257ac';  -- Buharlı Ütü Plus
update public.products set fp_score = 4.8, fp_partial = false where is_demo and id = 'd4274abb-1974-4172-a7f9-1a57a1a844d2';  -- Ege 5
update public.products set fp_score = null, fp_partial = true where is_demo and id = '69150d13-5d47-44d5-acb6-3fae8e657d24';  -- Fırçın Robot Süpürge
update public.products set fp_score = null, fp_partial = true where is_demo and id = '2fb5770e-1901-4d84-af42-e24ca0e68260';  -- Kahve Mini
update public.products set fp_score = 5.5, fp_partial = false where is_demo and id = '19f62611-5a59-4e5d-a307-12cbe1f1fce3';  -- Kora Slim 15
update public.products set fp_score = 0.6, fp_partial = true where is_demo and id = '5c918772-8a0a-4495-a7fc-d071fcd66d91';  -- Koşu Buds
update public.products set fp_score = 6.7, fp_partial = false where is_demo and id = '28165c15-94d2-4997-ab0b-0357bf4d02cb';  -- Lima X5
update public.products set fp_score = 4.9, fp_partial = false where is_demo and id = 'b13871f3-770d-4f5f-ab47-7445575e6de6';  -- Lima X5 Lite
update public.products set fp_score = 5.9, fp_partial = true where is_demo and id = '8d1dfe15-1e57-40c1-af1d-6b93410ce0ca';  -- Lumen Air 14
update public.products set fp_score = 4.4, fp_partial = true where is_demo and id = 'a62cc49c-5035-4404-a7dd-42abc1e86a86';  -- Mini 32
update public.products set fp_score = 7.3, fp_partial = false where is_demo and id = 'f130ba58-9b7b-4b96-a43d-66d24c2bbc02';  -- Mira Ultra
update public.products set fp_score = 5.5, fp_partial = false where is_demo and id = 'd21d16a7-e562-4db2-a3e6-2b79b2232dce';  -- Nova Book 13
update public.products set fp_score = 5.8, fp_partial = true where is_demo and id = 'ae31bb86-722f-494a-aa89-859586c2b04b';  -- Orion Oyuncu 16
update public.products set fp_score = 4.9, fp_partial = true where is_demo and id = '3bbc211e-0f9a-49c3-a8e7-02731ed6cce4';  -- Oyun X
update public.products set fp_score = 7.1, fp_partial = false where is_demo and id = 'f1a1d858-df01-438b-aea3-d420a02c07d0';  -- Parlak QLED 65
update public.products set fp_score = 4.5, fp_partial = false where is_demo and id = 'cbcf5d74-1c83-4f00-aaf1-e3d56e59305f';  -- Sade S2
update public.products set fp_score = 7.9, fp_partial = true where is_demo and id = '438492d2-8918-4284-af36-7c38536c59fd';  -- Sessiz Pro
update public.products set fp_score = 6.8, fp_partial = false where is_demo and id = '20baf4c1-230f-42a6-a9ea-d1c02e9f81a2';  -- Sinema OLED 55
update public.products set fp_score = 4.3, fp_partial = true where is_demo and id = 'c4eb5b60-0d1a-4af6-aef1-5a4e851aec07';  -- Stüdyo S1
update public.products set fp_score = 5.2, fp_partial = true where is_demo and id = '2d9ffde9-e934-4753-aec7-d89a22298485';  -- Tempo Air
update public.products set fp_score = 6.6, fp_partial = false where is_demo and id = '01ecd931-bd77-4435-a273-741bee372be5';  -- Tuna Pro 12
update public.products set fp_score = 5.8, fp_partial = false where is_demo and id = '2984fcab-12c8-4db0-a13d-8991f3ce9f42';  -- Vexa Pro 15
update public.products set fp_score = 4.4, fp_partial = false where is_demo and id = '102c2bb0-9bdc-4cd2-ab82-f56dcc2185b2';  -- Vista 43
update public.products set fp_score = 4.9, fp_partial = false where is_demo and id = 'a3f9f29d-5a47-49fe-a6c3-1d00bde4b196';  -- Vista 55
update public.products set fp_score = 5.5, fp_partial = true where is_demo and id = '11da0135-2a7d-42d2-a735-d518e8bc0821';  -- Zefir Öğrenci 14
