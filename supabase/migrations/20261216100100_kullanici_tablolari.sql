-- Faz 4 · Kullanıcıya ait tablolar: profiles, favorites, price_alerts, searches
-- Hepsi auth.users'a on delete cascade ile bağlı → hesap silinince tüm kayıtlar gider (KVKK).
-- Profilde ad tutulmaz; e-posta yalnızca auth.users içindedir.

create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  default_budget      numeric(12, 2) check (default_budget is null or default_budget > 0),
  interest_categories text[] not null default '{}',
  theme               text not null default 'system' check (theme in ('system', 'light', 'dark')),
  expo_push_token     text,
  created_at          timestamptz not null default now()
);

create table public.favorites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);
create index favorites_user_id_idx on public.favorites (user_id);

create table public.price_alerts (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  product_id       uuid not null references public.products (id) on delete cascade,
  target_price     numeric(12, 2) not null check (target_price > 0),
  is_active        boolean not null default true,
  last_notified_at timestamptz,
  created_at       timestamptz not null default now(),
  unique (user_id, product_id)
);
create index price_alerts_active_idx on public.price_alerts (is_active) where is_active;

create table public.searches (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  query_text text not null check (char_length(query_text) <= 500),
  parsed     jsonb,
  created_at timestamptz not null default now()
);
create index searches_user_created_idx on public.searches (user_id, created_at desc);

-- Kayıt olunca profiles satırını otomatik oluştur.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Arama geçmişi 90 gün sonra silinir (KVKK). pg_cron varsa her gece 03:00 (UTC) çalışır.
create function public.purge_old_searches()
returns void
language sql
set search_path = ''
as $$
  delete from public.searches where created_at < now() - interval '90 days';
$$;

revoke execute on function public.purge_old_searches() from public, anon, authenticated;
