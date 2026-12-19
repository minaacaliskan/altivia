-- Faz 9 · Favori fiyatları, fiyat geçmişi, push token ve bildirim işi testleri.
-- Çalıştırma (migration'lar yüklü bir veritabanında; seed gerekmez):
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/faz9_testleri.sql
-- Her test başarısızsa hata fırlatır; sonunda ROLLBACK yapılır, veritabanında iz kalmaz.
begin;

create schema testyardim9;
grant usage on schema testyardim9 to anon, authenticated, service_role;

create function testyardim9.giris_yap(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', uid::text, true);
end $$;

create function testyardim9.hata_bekle(sorgu text, beklenen_kod text, ad text) returns void language plpgsql as $$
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

create function testyardim9.esit_bekle(sorgu text, beklenen text, ad text) returns void language plpgsql as $$
declare sonuc text;
begin
  execute sorgu into sonuc;
  if sonuc is distinct from beklenen then
    raise exception 'KALDI  %: beklenen %, gelen %', ad, beklenen, sonuc;
  end if;
  raise notice 'GEÇTİ  %', ad;
end $$;

grant execute on all functions in schema testyardim9 to anon, authenticated, service_role;

-- Test verisi (yönetici olarak) ----------------------------------------------------
insert into public.categories (id, name) values ('t9-kat', 'Test kategori') on conflict do nothing;
insert into public.products (id, category_id, brand, model_name, is_demo) values
  ('99990000-0000-4000-8000-000000000001', 't9-kat', 'Marka', 'Pahalı Model', true),
  ('99990000-0000-4000-8000-000000000002', 't9-kat', 'Marka', 'Uygun Model', true),
  ('99990000-0000-4000-8000-000000000003', 't9-kat', 'Marka', 'Eski Fiyatlı Model', true);
insert into public.stores (id, name, domain, source_type) values
  ('99990000-0000-4000-8000-0000000000aa', 'Test Mağaza', 't9.example.com', 'demo');

-- Pahalı: 3 gün önce 30.000, bugün 25.000 · Uygun: bugün 18.000 · Eski: 10 gün önce 1.000 (stale)
insert into public.offers (product_id, store_id, price, url, checked_at, source, is_demo) values
  ('99990000-0000-4000-8000-000000000001', '99990000-0000-4000-8000-0000000000aa', 30000, 'https://t9.example.com/a', now() - interval '3 days', 'test', true),
  ('99990000-0000-4000-8000-000000000001', '99990000-0000-4000-8000-0000000000aa', 25000, 'https://t9.example.com/a', now() - interval '1 hour', 'test', true),
  ('99990000-0000-4000-8000-000000000002', '99990000-0000-4000-8000-0000000000aa', 18000, 'https://t9.example.com/b', now() - interval '1 hour', 'test', true),
  ('99990000-0000-4000-8000-000000000003', '99990000-0000-4000-8000-0000000000aa', 1000, 'https://t9.example.com/c', now() - interval '10 days', 'test', true);

insert into auth.users (id) values
  ('99990000-0000-4000-8000-00000000000a'),
  ('99990000-0000-4000-8000-00000000000b');
insert into public.profiles (id) values
  ('99990000-0000-4000-8000-00000000000a'),
  ('99990000-0000-4000-8000-00000000000b')
on conflict do nothing;

-- A kullanıcısı ---------------------------------------------------------------------
set local role authenticated;
select testyardim9.giris_yap('99990000-0000-4000-8000-00000000000a');

-- İstemci uydurma fiyat gönderse bile veritabanı gerçek fiyatı yazar.
insert into public.favorites (user_id, product_id, price_at_save, reference_product_id, reference_price_at_save)
values ('99990000-0000-4000-8000-00000000000a', '99990000-0000-4000-8000-000000000002', 1, '99990000-0000-4000-8000-000000000001', 999999);

select testyardim9.esit_bekle(
  'select price_at_save::int::text from public.favorites where product_id = ''99990000-0000-4000-8000-000000000002''',
  '18000', 'favori fiyatı veritabanından yazılır (istemci değeri yok sayılır)');
select testyardim9.esit_bekle(
  'select reference_price_at_save::int::text from public.favorites where product_id = ''99990000-0000-4000-8000-000000000002''',
  '25000', 'incelenen ürünün fiyatı veritabanından yazılır');

update public.favorites set price_at_save = 5 where product_id = '99990000-0000-4000-8000-000000000002';
select testyardim9.esit_bekle(
  'select price_at_save::int::text from public.favorites where product_id = ''99990000-0000-4000-8000-000000000002''',
  '18000', 'favoriye eklenme fiyatı sonradan değiştirilemez');

insert into public.favorites (user_id, product_id, reference_product_id)
values ('99990000-0000-4000-8000-00000000000a', '99990000-0000-4000-8000-000000000001', '99990000-0000-4000-8000-000000000001');
select testyardim9.esit_bekle(
  'select coalesce(reference_product_id::text, ''yok'') from public.favorites where product_id = ''99990000-0000-4000-8000-000000000001''',
  'yok', 'ürün kendisinin alternatifi olamaz');

-- Fiyat geçmişi: 2 farklı gün, en düşükler 30000 ve 25000
select testyardim9.esit_bekle(
  'select string_agg(min_price::int::text, '','' order by day) from public.price_history(''99990000-0000-4000-8000-000000000001'')',
  '30000,25000', 'fiyat geçmişi günlük en düşük fiyatı verir');
select testyardim9.esit_bekle(
  'select count(*)::text from public.price_history(''99990000-0000-4000-8000-000000000001'', 1)',
  '1', 'fiyat geçmişi gün sınırına uyar');

-- Push token biçimi
select testyardim9.hata_bekle(
  'update public.profiles set expo_push_token = ''https://kotu.example.com/x'' where id = ''99990000-0000-4000-8000-00000000000a''',
  '23514', 'Expo biçiminde olmayan push token reddedilir');
update public.profiles set expo_push_token = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]'
  where id = '99990000-0000-4000-8000-00000000000a';

-- Alarmlar: uygun model hedef 20.000 (fiyat 18.000 → tetikler), pahalı model hedef 20.000 (25.000 → tetiklemez),
-- eski fiyatlı model hedef 5.000 (fiyat 1.000 ama 10 günlük → tetiklemez)
insert into public.price_alerts (user_id, product_id, target_price) values
  ('99990000-0000-4000-8000-00000000000a', '99990000-0000-4000-8000-000000000002', 20000),
  ('99990000-0000-4000-8000-00000000000a', '99990000-0000-4000-8000-000000000001', 20000),
  ('99990000-0000-4000-8000-00000000000a', '99990000-0000-4000-8000-000000000003', 5000);

-- Kullanıcı bildirim işinin fonksiyonlarını çalıştıramaz
select testyardim9.hata_bekle('select * from public.claim_due_price_alerts()', '42501',
  'kullanıcı bildirim işini çalıştıramaz');
select testyardim9.hata_bekle('select public.clear_push_tokens(array[''x''])', '42501',
  'kullanıcı başkasının token''ını silemez');

-- B kullanıcısı A'nın favori ve alarmlarını görmez
select testyardim9.giris_yap('99990000-0000-4000-8000-00000000000b');
select testyardim9.esit_bekle('select count(*)::text from public.favorites', '0', 'B, A''nın favorilerini görmez');
select testyardim9.esit_bekle('select count(*)::text from public.price_alerts', '0', 'B, A''nın alarmlarını görmez');
reset role;

-- Sunucu (service_role) -------------------------------------------------------------
create table testyardim9._alarm as
  select id from public.price_alerts where product_id = '99990000-0000-4000-8000-000000000002';
grant select on testyardim9._alarm to service_role;
set local role service_role;
select testyardim9.esit_bekle(
  'select string_agg(product_name || '':'' || current_price::int, '','') from public.claim_due_price_alerts()',
  'Marka Uygun Model:18000', 'yalnızca hedefin altına düşen, güncel fiyatlı alarm bildirilir');
select testyardim9.esit_bekle('select count(*)::text from public.claim_due_price_alerts()', '0',
  'aynı ürün için 24 saatte en fazla 1 bildirim');
select public.unclaim_price_alerts(array(select id from testyardim9._alarm));
select testyardim9.esit_bekle('select count(*)::text from public.claim_due_price_alerts()', '1',
  'gönderilemeyen bildirim geri alınınca tekrar denenir');
select testyardim9.hata_bekle('select count(*) from public.price_alerts', '42501',
  'sunucu kullanıcı tablolarını doğrudan okuyamaz');
select public.clear_push_tokens(array['ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]']);
reset role;
select testyardim9.esit_bekle(
  'select coalesce(expo_push_token, ''yok'') from public.profiles where id = ''99990000-0000-4000-8000-00000000000a''',
  'yok', 'geçersiz cihaz token''ı temizlenir');

rollback;
