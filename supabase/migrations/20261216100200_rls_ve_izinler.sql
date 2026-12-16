-- Faz 4 · RLS: tüm tablolarda açık.
-- Katalog: herkes okur, yazma politikası yok → yalnızca service_role (RLS'yi aşar).
-- Kullanıcı tabloları: yalnızca auth.uid() = sahibi.
-- (select auth.uid()) biçimi: satır başına değil, sorgu başına bir kez hesaplanır (performans).

alter table public.categories   enable row level security;
alter table public.products     enable row level security;
alter table public.stores       enable row level security;
alter table public.offers       enable row level security;
alter table public.profiles     enable row level security;
alter table public.favorites    enable row level security;
alter table public.price_alerts enable row level security;
alter table public.searches     enable row level security;

-- Katalog: okuma
create policy "katalog herkese okunur" on public.categories for select to anon, authenticated using (true);
create policy "katalog herkese okunur" on public.products   for select to anon, authenticated using (true);
create policy "katalog herkese okunur" on public.stores     for select to anon, authenticated using (true);
create policy "katalog herkese okunur" on public.offers     for select to anon, authenticated using (true);

-- Derinlemesine savunma: politika olmasa bile istemci rolleri katalogda yazamasın.
revoke insert, update, delete, truncate on
  public.categories, public.products, public.stores, public.offers from anon, authenticated;

-- profiles: kendi satırı (silme yok; hesap silinince cascade ile gider)
create policy "profil kendi satırını okur" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profil kendi satırını ekler" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profil kendi satırını günceller" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke delete on public.profiles from anon, authenticated;

-- favorites / price_alerts / searches: yalnızca sahibi okur ve yazar
create policy "favori sahibi" on public.favorites
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "alarm sahibi" on public.price_alerts
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "arama sahibi" on public.searches
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Giriş yapmamış (anon) kullanıcı kullanıcı tablolarına hiç erişemesin.
revoke all on public.profiles, public.favorites, public.price_alerts, public.searches from anon;
