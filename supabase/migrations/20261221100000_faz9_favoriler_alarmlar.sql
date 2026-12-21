-- Faz 9 · Favoriler, fiyat takibi ve tasarruf raporu.
-- Bkz. docs/roadmap/faz-9.md
-- Tekrar çalıştırılabilir (if not exists / create or replace) — SQL Editor'de elle uygulanabilir.
--
-- Bu dosya şunları ekler:
--   1. favorites: favoriye eklendiği andaki fiyat (değişim oku ↑ ↓ için) ve "hangi ürünün yerine seçildi"
--      bilgisi (tasarruf raporu için). Fiyatları istemci değil veritabanı yazar → uydurma fiyat giremez.
--   2. price_history(): bir ürünün son 30 günlük günlük en düşük fiyatı (grafik için).
--   3. profiles.expo_push_token için biçim kontrolü.
--   4. Bildirim işi için yalnızca sunucunun (service_role) çalıştırabileceği 3 fonksiyon:
--      claim_due_price_alerts / unclaim_price_alerts / clear_push_tokens.
--      Sunucuya kullanıcı tablolarında doğrudan okuma/yazma izni VERİLMEZ; yalnızca bu dar kapılar açılır.

-- ------------------------------------------------------------------ favorites
alter table public.favorites add column if not exists price_at_save           numeric(12, 2);
alter table public.favorites add column if not exists reference_product_id    uuid
  references public.products (id) on delete set null;
alter table public.favorites add column if not exists reference_price_at_save numeric(12, 2);

-- Fiyatları veritabanı doldurur: istemcinin gönderdiği değer yok sayılır.
--   price_at_save           = ürünün o anki en düşük fiyatı
--   reference_price_at_save = incelenen (yerine seçilen) ürünün o anki en düşük fiyatı
create or replace function public.favorites_set_prices()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    select min(co.price) into new.price_at_save
    from public.current_offers co
    where co.product_id = new.product_id;
  else
    new.price_at_save := old.price_at_save; -- ilk kaydedilen fiyat değişmez
  end if;

  if new.reference_product_id is null or new.reference_product_id = new.product_id then
    new.reference_product_id := null;
    new.reference_price_at_save := null;
  elsif tg_op = 'INSERT' or new.reference_product_id is distinct from old.reference_product_id then
    select min(co.price) into new.reference_price_at_save
    from public.current_offers co
    where co.product_id = new.reference_product_id;
  else
    new.reference_price_at_save := old.reference_price_at_save;
  end if;
  return new;
end;
$$;

drop trigger if exists favorites_set_prices_trg on public.favorites;
create trigger favorites_set_prices_trg
  before insert or update on public.favorites
  for each row execute function public.favorites_set_prices();

-- --------------------------------------------------------------- price_alerts
create index if not exists price_alerts_product_idx on public.price_alerts (product_id) where is_active;

-- ------------------------------------------------------------- price_history
-- Ürünün son p_days gündeki (en çok 90) günlük en düşük fiyatı. Gün, Türkiye saatine göre.
-- Yalnızca aktif mağazalar; demo fiyat varsa is_demo = true (arayüz "Demo veri" yazar).
create or replace function public.price_history(p_product_id uuid, p_days int default 30)
returns table (day date, min_price numeric, is_demo boolean, offer_count int)
language sql
stable
set search_path = ''
as $$
  select
    (o.checked_at at time zone 'Europe/Istanbul')::date as day,
    min(o.price) as min_price,
    bool_or(o.is_demo) as is_demo,
    count(*)::int as offer_count
  from public.offers o
  join public.stores s on s.id = o.store_id and s.is_active
  where o.product_id = p_product_id
    and o.currency = 'TRY'
    and o.checked_at >= now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 90))
  group by 1
  order by 1;
$$;

revoke execute on function public.price_history(uuid, int) from public;
grant execute on function public.price_history(uuid, int) to anon, authenticated, service_role;

-- ------------------------------------------------------------------ profiles
-- Push token yalnızca Expo biçiminde olabilir (başka bir adrese bildirim yönlendirilemez).
alter table public.profiles add column if not exists push_token_updated_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_expo_push_token_check') then
    alter table public.profiles add constraint profiles_expo_push_token_check
      check (expo_push_token is null
             or expo_push_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$');
  end if;
end $$;

-- ------------------------------------------------- bildirim işi (yalnızca sunucu)
-- Hedefin altına düşen alarmları "sahiplenir": last_notified_at'i şimdi yapar ve bildirilecekleri döndürür.
-- Tek sorgu = toplu kontrol (ürün başına istek yok). Aynı ürün için 24 saatte en fazla 1 bildirim.
-- İki iş aynı anda çalışsa bile bir alarm bir kez sahiplenilir (UPDATE ... RETURNING).
-- Eski ("güncel olmayabilir") fiyat bildirim tetiklemez.
create or replace function public.claim_due_price_alerts(p_limit int default 500)
returns table (
  alert_id      uuid,
  product_id    uuid,
  product_name  text,
  target_price  numeric,
  current_price numeric,
  store_name    text,
  is_demo       boolean,
  push_token    text
)
language sql
security definer
set search_path = ''
as $$
  with due as (
    select pa.id, pa.product_id, pa.target_price, best.price, best.store_name, best.is_demo,
           pr.expo_push_token
    from public.price_alerts pa
    join public.profiles pr on pr.id = pa.user_id and pr.expo_push_token is not null
    cross join lateral (
      select co.price, co.store_name, co.is_demo
      from public.current_offers co
      where co.product_id = pa.product_id and not co.is_stale and co.currency = 'TRY'
      order by co.price
      limit 1
    ) best
    where pa.is_active
      and best.price <= pa.target_price
      and (pa.last_notified_at is null or pa.last_notified_at < now() - interval '24 hours')
    order by pa.id
    limit least(greatest(coalesce(p_limit, 500), 1), 5000)
    for update of pa skip locked
  ),
  claimed as (
    update public.price_alerts pa
    set last_notified_at = now()
    from due
    where pa.id = due.id
    returning pa.id
  )
  select due.id, due.product_id,
         trim(p.brand || ' ' || p.model_name || coalesce(' ' || p.variant, '')),
         due.target_price, due.price, due.store_name, due.is_demo, due.expo_push_token
  from due
  join claimed on claimed.id = due.id
  join public.products p on p.id = due.product_id;
$$;

-- Bildirim gönderilemediyse sahiplenmeyi geri al (bir sonraki turda tekrar denenir).
create or replace function public.unclaim_price_alerts(p_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.price_alerts set last_notified_at = null
  where id = any(p_ids) and last_notified_at > now() - interval '1 hour';
$$;

-- Expo "DeviceNotRegistered" dediyse (uygulama silinmiş / izin kapatılmış) token'ı temizle.
create or replace function public.clear_push_tokens(p_tokens text[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set expo_push_token = null, push_token_updated_at = now()
  where expo_push_token = any(p_tokens);
$$;

revoke execute on function public.claim_due_price_alerts(int) from public, anon, authenticated;
revoke execute on function public.unclaim_price_alerts(uuid[]) from public, anon, authenticated;
revoke execute on function public.clear_push_tokens(text[]) from public, anon, authenticated;
grant execute on function public.claim_due_price_alerts(int) to service_role;
grant execute on function public.unclaim_price_alerts(uuid[]) to service_role;
grant execute on function public.clear_push_tokens(text[]) to service_role;
