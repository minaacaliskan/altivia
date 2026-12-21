-- Faz 4 · RLS ve veri bütünlüğü testleri.
-- Çalıştırma (migration + seed yüklü bir veritabanında):  psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_testleri.sql
-- Her test başarısızsa hata fırlatır; sonunda ROLLBACK yapılır, veritabanında iz kalmaz.
begin;

create schema testyardim;
grant usage on schema testyardim to anon, authenticated;

-- Test yardımcıları -------------------------------------------------------
create function testyardim.giris_yap(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
end $$;

create function testyardim.hata_bekle(sorgu text, beklenen_kod text, ad text) returns void language plpgsql as $$
begin
  begin
    execute sorgu;
  exception when others then
    if sqlstate = beklenen_kod then
      raise notice 'GEÇTİ  %', ad; return;
    end if;
    raise exception 'KALDI  %: beklenen % ama % geldi (%)', ad, beklenen_kod, sqlstate, sqlerrm;
  end;
  raise exception 'KALDI  %: hata beklenirken sorgu başarılı oldu', ad;
end $$;

create function testyardim.sayi_bekle(sorgu text, beklenen int, ad text) returns void language plpgsql as $$
declare sonuc int;
begin
  execute sorgu into sonuc;
  if sonuc is distinct from beklenen then
    raise exception 'KALDI  %: beklenen %, gelen %', ad, beklenen, sonuc;
  end if;
  raise notice 'GEÇTİ  %', ad;
end $$;

grant execute on all functions in schema testyardim to anon, authenticated;

-- İki test kullanıcısı (yönetici olarak; trigger profiles satırını açar) ----------
insert into auth.users (id) values
  ('aaaaaaaa-0000-4000-8000-000000000001'),
  ('bbbbbbbb-0000-4000-8000-000000000002');

select testyardim.sayi_bekle('select count(*) from public.profiles where id in (''aaaaaaaa-0000-4000-8000-000000000001'',''bbbbbbbb-0000-4000-8000-000000000002'')',
                          2, 'kayıt olunca profiles satırı otomatik açılır');

create table testyardim._p as select id from public.products order by id limit 2;
grant select on testyardim._p to authenticated;

-- A kullanıcısı: favori, alarm, arama ekler ---------------------------------------
set local role authenticated;
select testyardim.giris_yap('aaaaaaaa-0000-4000-8000-000000000001');
insert into public.favorites (user_id, product_id)
  select 'aaaaaaaa-0000-4000-8000-000000000001', id from testyardim._p limit 1;
insert into public.price_alerts (user_id, product_id, target_price)
  select 'aaaaaaaa-0000-4000-8000-000000000001', id, 1000 from testyardim._p limit 1;
insert into public.searches (user_id, query_text)
  values ('aaaaaaaa-0000-4000-8000-000000000001', '16 GB RAM laptop 25 bin TL altı');
select testyardim.sayi_bekle('select count(*) from public.favorites', 1, 'A kendi favorisini görür');

-- B kullanıcısı: A'nın verisine erişemez --------------------------------------------
select testyardim.giris_yap('bbbbbbbb-0000-4000-8000-000000000002');
select testyardim.sayi_bekle('select count(*) from public.favorites', 0, 'B, A''nın favorisini okuyunca boş döner');
select testyardim.sayi_bekle('select count(*) from public.price_alerts', 0, 'B, A''nın alarmını göremez');
select testyardim.sayi_bekle('select count(*) from public.searches', 0, 'B, A''nın aramalarını göremez');
select testyardim.sayi_bekle('select count(*) from public.profiles', 1, 'B yalnızca kendi profilini görür');
select testyardim.hata_bekle($q$insert into public.favorites (user_id, product_id)
  select 'aaaaaaaa-0000-4000-8000-000000000001', id from testyardim._p limit 1$q$, '42501', 'B, A adına favori ekleyemez');
select testyardim.hata_bekle($q$insert into public.searches (user_id, query_text)
  values ('bbbbbbbb-0000-4000-8000-000000000002', repeat('x', 501))$q$, '23514', 'Arama metni 500 karakteri aşamaz');
select testyardim.sayi_bekle($q$with u as (update public.favorites set created_at = now() returning 1) select count(*) from u$q$, 0, 'B, A''nın favorisini güncelleyemez');
select testyardim.sayi_bekle($q$with d as (delete from public.favorites returning 1) select count(*) from d$q$, 0, 'B, A''nın favorisini silemez');

-- Faz 10 · Başka kullanıcının verisine yazma denemeleri --------------------------------
select testyardim.hata_bekle($q$insert into public.price_alerts (user_id, product_id, target_price)
  select 'aaaaaaaa-0000-4000-8000-000000000001', id, 1 from testyardim._p limit 1$q$, '42501', 'B, A adına alarm kuramaz');
select testyardim.sayi_bekle($q$with u as (update public.price_alerts set target_price = 1 returning 1) select count(*) from u$q$, 0, 'B, A''nın alarmını değiştiremez');
select testyardim.sayi_bekle($q$with u as (update public.profiles set theme = 'dark'
  where id = 'aaaaaaaa-0000-4000-8000-000000000001' returning 1) select count(*) from u$q$, 0, 'B, A''nın profilini değiştiremez');
select testyardim.hata_bekle($q$insert into public.searches (user_id, query_text)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'x')$q$, '42501', 'B, A adına arama kaydedemez');
insert into public.favorites (user_id, product_id)
  select 'bbbbbbbb-0000-4000-8000-000000000002', id from testyardim._p limit 1;
select testyardim.hata_bekle($q$update public.favorites set user_id = 'aaaaaaaa-0000-4000-8000-000000000001'$q$,
  '42501', 'B, kendi favorisini A''nın üzerine geçiremez');
delete from public.favorites;

-- Katalog: yazma yok -------------------------------------------------------------------
select testyardim.hata_bekle($q$insert into public.products (category_id, brand, model_name) values ('telefon','X','Y')$q$, '42501', 'Giriş yapmış kullanıcı ürün ekleyemez');
select testyardim.hata_bekle($q$update public.offers set price = 1$q$, '42501', 'Giriş yapmış kullanıcı fiyat değiştiremez');
select testyardim.hata_bekle($q$delete from public.stores$q$, '42501', 'Giriş yapmış kullanıcı mağaza silemez');
select testyardim.sayi_bekle('select (count(*) > 0)::int from public.products', 1, 'Giriş yapmış kullanıcı kataloğu okur');

-- anon -------------------------------------------------------------------------------------
reset role; set local role anon;
select testyardim.sayi_bekle('select (count(*) > 0)::int from public.products', 1, 'anon kataloğu okur');
select testyardim.hata_bekle('select * from public.favorites', '42501', 'anon favorilere erişemez');
select testyardim.hata_bekle('select * from public.profiles', '42501', 'anon profillere erişemez');
select testyardim.hata_bekle($q$insert into public.offers (product_id, store_id, price, url, checked_at, source)
  select p.id, s.id, 1, 'https://x', now(), 'x' from public.products p, public.stores s limit 1$q$, '42501', 'anon fiyat ekleyemez');

-- search_products RPC --------------------------------------------------------------------
select testyardim.sayi_bekle('select count(*) from public.search_products()', 20, 'search_products sayfa başına 20 kayıt döner');
select testyardim.sayi_bekle($q$select count(*) from public.search_products(p_category => 'laptop')$q$, 7, 'kategori filtresi çalışır (7 laptop)');
select testyardim.sayi_bekle($q$select count(*) from public.search_products(max_price => 1)$q$, 0, 'bütçe filtresi çalışır');
select testyardim.sayi_bekle($q$select count(*) from public.search_products() where best_is_demo is not true$q$, 0, 'tüm demo fiyatlar best_is_demo = true');

-- Bütünlük (yönetici olarak) ---------------------------------------------------------------
reset role;
select testyardim.hata_bekle($q$insert into public.offers (product_id, store_id, price, url, checked_at, source)
  select p.id, s.id, 100, 'https://baska-site.example/urun', now(), 'x' from public.products p, public.stores s limit 1$q$,
  'P0001', 'Teklif linki mağaza alan adıyla eşleşmezse reddedilir');
select testyardim.hata_bekle($q$insert into public.offers (product_id, store_id, price, url, checked_at, source)
  select p.id, s.id, 0, 'https://' || s.domain || '/x', now(), 'x' from public.products p, public.stores s limit 1$q$,
  '23514', 'Fiyat 0 veya negatif olamaz');

-- Hesap silme (KVKK): kullanıcı silinince tüm kayıtları gider ------------------------------
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select testyardim.sayi_bekle($q$select (select count(*) from public.profiles where id = 'aaaaaaaa-0000-4000-8000-000000000001')
  + (select count(*) from public.favorites where user_id = 'aaaaaaaa-0000-4000-8000-000000000001')
  + (select count(*) from public.price_alerts where user_id = 'aaaaaaaa-0000-4000-8000-000000000001')
  + (select count(*) from public.searches where user_id = 'aaaaaaaa-0000-4000-8000-000000000001')$q$,
  0, 'hesap silinince profil, favori, alarm ve aramalar da silinir');

rollback;
