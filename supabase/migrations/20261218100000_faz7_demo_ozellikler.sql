-- Faz 7 · Demo ürünlere ekran kartı (laptop) ve kamera (telefon) bilgisi.
-- Neden: F/P puanı "oyun" ve "kamera önemli" isteklerinde bu özelliklere bakar; bilgi yoksa puan "kısmi veri" olur.
-- Yalnızca DEMO ürünler güncellenir (is_demo = true). Değerler uydurmadır, seed.sql ile aynıdır.
-- Taze kurulumda (db reset) bu dosya seed'den önce çalışır ve 0 satır günceller; sorun değil.

update public.products set specs = specs || jsonb_build_object('Ekran kartı', 'Dahili (Radeon)'), updated_at = now()
  where id = '8d1dfe15-1e57-40c1-af1d-6b93410ce0ca' and is_demo;  -- Lumen Air 14
update public.products set specs = specs || jsonb_build_object('Ekran kartı', 'Dahili (Iris Xe)'), updated_at = now()
  where id = '19f62611-5a59-4e5d-a307-12cbe1f1fce3' and is_demo;  -- Kora Slim 15
update public.products set specs = specs || jsonb_build_object('Ekran kartı', 'Dahili (Radeon)'), updated_at = now()
  where id = '2984fcab-12c8-4db0-a13d-8991f3ce9f42' and is_demo;  -- Vexa Pro 15
update public.products set specs = specs || jsonb_build_object('Ekran kartı', 'Dahili (UHD)'), updated_at = now()
  where id = 'd21d16a7-e562-4db2-a3e6-2b79b2232dce' and is_demo;  -- Nova Book 13
update public.products set specs = specs || jsonb_build_object('Ekran kartı', 'RTX 4060'), updated_at = now()
  where id = 'ae31bb86-722f-494a-aa89-859586c2b04b' and is_demo;  -- Orion Oyuncu 16
update public.products set specs = specs || jsonb_build_object('Ekran kartı', 'Dahili (UHD)'), updated_at = now()
  where id = '11da0135-2a7d-42d2-a735-d518e8bc0821' and is_demo;  -- Zefir Öğrenci 14
update public.products set specs = specs || jsonb_build_object('Ekran kartı', 'RTX 4050'), updated_at = now()
  where id = 'f918157b-3676-47c1-a924-c41bbc041b1e' and is_demo;  -- Arda Yaratıcı 16
update public.products set specs = specs || jsonb_build_object('Kamera', '50 MP'), updated_at = now()
  where id = '28165c15-94d2-4997-ab0b-0357bf4d02cb' and is_demo;  -- Lima X5
update public.products set specs = specs || jsonb_build_object('Kamera', '13 MP'), updated_at = now()
  where id = 'b13871f3-770d-4f5f-ab47-7445575e6de6' and is_demo;  -- Lima X5 Lite
update public.products set specs = specs || jsonb_build_object('Kamera', '8 MP'), updated_at = now()
  where id = 'cbcf5d74-1c83-4f00-aaf1-e3d56e59305f' and is_demo;  -- Sade S2
update public.products set specs = specs || jsonb_build_object('Kamera', '50 MP OIS + 12 MP ultra geniş'), updated_at = now()
  where id = '01ecd931-bd77-4435-a273-741bee372be5' and is_demo;  -- Tuna Pro 12
update public.products set specs = specs || jsonb_build_object('Kamera', '64 MP + 8 MP ultra geniş'), updated_at = now()
  where id = '7ba49a95-5aee-4e7f-afb8-d3f70b28ee21' and is_demo;  -- Bora Max
update public.products set specs = specs || jsonb_build_object('Kamera', '200 MP OIS + 50 MP tele'), updated_at = now()
  where id = 'f130ba58-9b7b-4b96-a43d-66d24c2bbc02' and is_demo;  -- Mira Ultra
update public.products set specs = specs || jsonb_build_object('Kamera', '13 MP'), updated_at = now()
  where id = 'd4274abb-1974-4172-a7f9-1a57a1a844d2' and is_demo;  -- Ege 5
