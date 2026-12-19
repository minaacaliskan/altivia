-- Faz 8 · Çok kategorili katalog: Makyaj, Cilt bakımı, Giyim, Ayakkabı.
-- Kategoriler + DEMO ürünler + DEMO fiyatlar (hepsi UYDURMADIR, is_demo = true → uygulamada "Demo veri" rozeti).
-- Ürün kimlikleri sabittir; dosya tekrar çalıştırılabilir (ürün varsa atlanır, fiyat bir kez eklenir).
-- F/P puanları api/app/recommend/scoring.py · catalog_scores ile hesaplandı (scripts.score_products ile aynı).
-- Kategoriye özel özellik adları (spec_schema.keys) ürün detayında bu sırayla gösterilir; puan kuralları
-- api/app/recommend/features.py içindedir.

insert into public.categories (id, name, spec_schema) values
  ('makyaj', 'Makyaj', '{"keys": ["Tür", "Bitiş", "Kalıcılık", "Ton sayısı", "Suya dayanıklı", "SPF", "Cilt tipi", "Vegan", "Hacim"]}'::jsonb),
  ('cilt-bakimi', 'Cilt bakımı', '{"keys": ["Tür", "Cilt tipi", "Etken madde", "SPF", "Hacim", "Parfüm", "Dermatolojik test"]}'::jsonb),
  ('giyim', 'Giyim', '{"keys": ["Tür", "Kumaş", "Gramaj", "Kalıp", "Bedenler", "Yıkama", "Renk"]}'::jsonb),
  ('ayakkabi', 'Ayakkabı', '{"keys": ["Tür", "Üst malzeme", "Taban", "Yastıklama", "Su geçirmezlik", "Ağırlık", "Numaralar"]}'::jsonb)
on conflict (id) do update set name = excluded.name, spec_schema = excluded.spec_schema;

insert into public.products (id, category_id, brand, model_name, summary, specs, is_demo, fp_score, fp_partial) values
  ('fa807571-5d42-5c4a-bedf-80202cf07ef6', 'makyaj', 'Lale', 'Lale Mat Ruj', 'Gün boyu kalıcı mat ruj; 18 ton seçeneği, vegan formül.', '{"Tür": "Ruj", "Bitiş": "Mat", "Kalıcılık": "12 saat", "Ton sayısı": "18", "Suya dayanıklı": "Hayır", "SPF": "Yok", "Vegan": "Evet", "Hacim": "3,5 g"}'::jsonb, true, 5.0, false),
  ('f6bfa7ac-53ef-5e32-b85d-0c176d73c39e', 'makyaj', 'Nehir', 'Nehir Uzun Süreli Fondöten', '24 saate kadar kalıcı, 32 tonlu, suya dayanıklı fondöten.', '{"Tür": "Fondöten", "Bitiş": "Doğal mat", "Kalıcılık": "24 saat", "Ton sayısı": "32", "Suya dayanıklı": "Evet", "SPF": "SPF 15", "Cilt tipi": "Tüm ciltler", "Vegan": "Hayır", "Hacim": "30 ml"}'::jsonb, true, 9.4, false),
  ('9af75b42-dd5b-537f-aad7-5a537525620d', 'makyaj', 'Ayla', 'Ayla Hacim Maskara', 'Suya dayanıklı, topaklanmayan hacim maskarası.', '{"Tür": "Maskara", "Kalıcılık": "16 saat", "Ton sayısı": "2", "Suya dayanıklı": "Evet", "SPF": "Yok", "Vegan": "Evet", "Hacim": "9 ml"}'::jsonb, true, 6.5, false),
  ('128ad8b6-8c55-5602-b40d-d2a1f8cd587e', 'makyaj', 'Defne', 'Defne BB Krem', 'Hafif kapatıcılık ve SPF 30; kuru ve normal ciltler için.', '{"Tür": "BB krem", "Bitiş": "Saten", "Kalıcılık": "8 saat", "Ton sayısı": "6", "Suya dayanıklı": "Hayır", "SPF": "SPF 30", "Cilt tipi": "Kuru ve normal", "Vegan": "Hayır", "Hacim": "40 ml"}'::jsonb, true, 2.1, false),
  ('caf72c57-063d-57c5-826a-1f98abef6c8b', 'makyaj', 'Sedef', 'Sedef Far Paleti', '12 renkli mat ve simli göz farı paleti.', '{"Tür": "Far paleti", "Bitiş": "Mat ve simli", "Kalıcılık": "10 saat", "Ton sayısı": "12", "Suya dayanıklı": "Hayır", "SPF": "Yok", "Vegan": "Evet"}'::jsonb, true, 3.1, false),
  ('1f6af729-984e-5e3f-a2bb-d96f591366a6', 'cilt-bakimi', 'Pura', 'Pura Nemlendirici Jel', 'Yağlı ve karma ciltler için hafif, parfümsüz jel nemlendirici.', '{"Tür": "Nemlendirici", "Cilt tipi": "Yağlı ve karma", "Etken madde": "Hyaluronik asit, niasinamid", "SPF": "Yok", "Hacim": "50 ml", "Parfüm": "Parfümsüz", "Dermatolojik test": "Evet"}'::jsonb, true, 7.8, false),
  ('16f4d41b-e74a-5f19-bc27-31b1611022c4', 'cilt-bakimi', 'Güneşli', 'Güneşli SPF 50 Krem', 'Yüksek korumalı, parfümsüz güneş kremi; tüm ciltler.', '{"Tür": "Güneş kremi", "Cilt tipi": "Tüm ciltler", "Etken madde": "E vitamini", "SPF": "SPF 50+", "Hacim": "50 ml", "Parfüm": "Parfümsüz", "Dermatolojik test": "Evet"}'::jsonb, true, 7.6, false),
  ('8fdd04c9-50af-53c6-a95f-ee2c15dd99ce', 'cilt-bakimi', 'Kadife', 'Kadife Bariyer Krem', 'Kuru ve hassas ciltler için seramidli onarıcı krem.', '{"Tür": "Nemlendirici", "Cilt tipi": "Kuru ve hassas", "Etken madde": "Seramid, panthenol, skualan", "SPF": "Yok", "Hacim": "75 ml", "Parfüm": "Parfümsüz", "Dermatolojik test": "Evet"}'::jsonb, true, 7.9, false),
  ('cee138fe-7a7a-57f8-9a93-4bd1a6614539', 'cilt-bakimi', 'Ferah', 'Ferah SPF 30 Günlük Krem', 'Günlük kullanım için SPF 30''lu nemlendirici.', '{"Tür": "Nemlendirici", "Cilt tipi": "Normal ve karma", "Etken madde": "Hyaluronik asit", "SPF": "SPF 30", "Hacim": "50 ml", "Parfüm": "Hafif parfümlü", "Dermatolojik test": "Evet"}'::jsonb, true, 6.3, false),
  ('ca423910-4777-56e2-badc-65459f45bfbe', 'cilt-bakimi', 'Arı', 'Arı Arındırıcı Tonik', 'Yağlı ve akneye eğilimli ciltler için BHA''lı tonik.', '{"Tür": "Tonik", "Cilt tipi": "Yağlı, akneye eğilimli", "Etken madde": "Salisilik asit (BHA), çinko", "SPF": "Yok", "Hacim": "200 ml", "Parfüm": "Parfümlü", "Dermatolojik test": "Hayır"}'::jsonb, true, 6.5, false),
  ('55c2f83f-5131-53f0-9997-015c97991c58', 'cilt-bakimi', 'Işıltı', 'Işıltı C Vitamini Serum', 'Aydınlatıcı C vitaminli serum; tüm ciltler.', '{"Tür": "Serum", "Cilt tipi": "Tüm ciltler", "Etken madde": "C vitamini, hyaluronik asit", "SPF": "Yok", "Hacim": "30 ml", "Parfüm": "Parfümsüz", "Dermatolojik test": "Evet"}'::jsonb, true, 6.6, false),
  ('8ea84f7d-6a40-54b3-911a-6822d473f98f', 'giyim', 'Pamukkale', 'Pamukkale Basic Tişört', '%100 pamuk, günlük kullanım için düz tişört.', '{"Tür": "Tişört", "Kumaş": "%100 pamuk", "Gramaj": "180 g/m²", "Kalıp": "Regular", "Bedenler": "XS, S, M, L, XL, XXL", "Yıkama": "30°C makinede", "Renk": "Beyaz"}'::jsonb, true, 8.2, false),
  ('b4fb8e4a-05bc-5c12-a077-e635856e7302', 'giyim', 'Rüzgar', 'Rüzgar Oversize Sweatshirt', 'Kalın, içi şardonlu oversize sweatshirt.', '{"Tür": "Sweatshirt", "Kumaş": "%80 pamuk %20 polyester", "Gramaj": "300 g/m²", "Kalıp": "Oversize", "Bedenler": "S, M, L, XL", "Yıkama": "30°C makinede", "Renk": "Gri"}'::jsonb, true, 7.0, false),
  ('c1a5ac59-bef2-5596-871f-818f72154831', 'giyim', 'Kervan', 'Kervan Keten Gömlek', 'Yaz için ince, nefes alan keten gömlek.', '{"Tür": "Gömlek", "Kumaş": "%100 keten", "Gramaj": "140 g/m²", "Kalıp": "Regular", "Bedenler": "S, M, L, XL", "Yıkama": "Elde yıkama", "Renk": "Bej"}'::jsonb, true, 4.3, false),
  ('085212be-67d4-56ea-8128-b0d36aa352c8', 'giyim', 'Atlas', 'Atlas Yün Kaban', 'Kış için yün karışımlı, kalın kaban.', '{"Tür": "Kaban", "Kumaş": "%70 yün %30 polyester", "Gramaj": "450 g/m²", "Kalıp": "Regular", "Bedenler": "M, L, XL", "Yıkama": "Kuru temizleme", "Renk": "Lacivert"}'::jsonb, true, 4.2, false),
  ('273f91b4-5f57-56e3-8a53-c8b44fbae6bd', 'giyim', 'Koşucu', 'Koşucu Dry-Fit Tişört', 'Ter atan, hafif polyester spor tişörtü.', '{"Tür": "Spor tişört", "Kumaş": "%100 polyester", "Gramaj": "130 g/m²", "Kalıp": "Slim", "Bedenler": "S, M, L, XL, XXL", "Yıkama": "30°C makinede", "Renk": "Siyah"}'::jsonb, true, 4.6, false),
  ('98f75d47-5d1b-51e6-ad79-122262645c64', 'giyim', 'Liman', 'Liman Slim Fit Pantolon', 'Hafif esnek, iş ve günlük için pamuklu pantolon.', '{"Tür": "Pantolon", "Kumaş": "%98 pamuk %2 elastan", "Gramaj": "260 g/m²", "Kalıp": "Slim fit", "Bedenler": "36, 38, 40, 42, 44", "Yıkama": "30°C makinede", "Renk": "Haki"}'::jsonb, true, 7.0, false),
  ('86f97ab3-7be5-5e6a-8c2a-5b94089ed054', 'ayakkabi', 'Hızlı', 'Hızlı Koşu R1', 'Jel yastıklı, hafif file koşu ayakkabısı.', '{"Tür": "Koşu ayakkabısı", "Üst malzeme": "File (mesh)", "Taban": "EVA + kauçuk", "Yastıklama": "Jel", "Su geçirmezlik": "Yok", "Ağırlık": "260 g", "Numaralar": "36-46"}'::jsonb, true, 7.1, false),
  ('04f1b220-bac3-5313-b10d-0bfc5542d8b4', 'ayakkabi', 'Patika', 'Patika Su Geçirmez Bot', 'Hakiki deri, su geçirmez kışlık bot.', '{"Tür": "Bot", "Üst malzeme": "Hakiki deri", "Taban": "Kauçuk", "Yastıklama": "Standart", "Su geçirmezlik": "Var", "Ağırlık": "520 g", "Numaralar": "38-45"}'::jsonb, true, 7.1, false),
  ('34a15678-0099-58dd-98e8-10f4c3689886', 'ayakkabi', 'Şehir', 'Şehir Günlük Sneaker', 'Günlük kullanım için uygun fiyatlı sneaker.', '{"Tür": "Sneaker", "Üst malzeme": "Suni deri", "Taban": "Kauçuk", "Yastıklama": "Standart", "Su geçirmezlik": "Yok", "Ağırlık": "380 g", "Numaralar": "36-44"}'::jsonb, true, 6.8, false),
  ('89eb46d2-5b12-5b8b-888d-4602fe2ca1d6', 'ayakkabi', 'Ofis', 'Ofis Klasik Deri Ayakkabı', 'İş için hakiki deri klasik ayakkabı.', '{"Tür": "Klasik ayakkabı", "Üst malzeme": "Hakiki deri", "Taban": "Termo", "Yastıklama": "Yok", "Su geçirmezlik": "Yok", "Ağırlık": "450 g", "Numaralar": "39-45"}'::jsonb, true, 4.8, false),
  ('5f863b8e-c045-5b4c-b36c-e957f205eda6', 'ayakkabi', 'Doğa', 'Doğa Trekking Ayakkabısı', 'Gore-Tex membranlı, kauçuk tabanlı yürüyüş ayakkabısı.', '{"Tür": "Trekking ayakkabısı", "Üst malzeme": "Süet ve tekstil", "Taban": "Kauçuk", "Yastıklama": "Var", "Su geçirmezlik": "Var (Gore-Tex)", "Ağırlık": "430 g", "Numaralar": "37-46"}'::jsonb, true, 7.4, false),
  ('80f334f9-e082-5b4b-bf9a-fefc383e3ae1', 'ayakkabi', 'Esinti', 'Esinti Örgü Spor Ayakkabı', 'Çok hafif örgü spor ayakkabı; köpük taban.', '{"Tür": "Spor ayakkabı", "Üst malzeme": "Örgü tekstil", "Taban": "EVA", "Yastıklama": "Köpük", "Su geçirmezlik": "Yok", "Ağırlık": "220 g", "Numaralar": "36-43"}'::jsonb, true, 7.8, false)
on conflict (id) do nothing;

-- Fiyatlar: yalnızca bu ürün için o mağazada hiç demo fiyat yoksa eklenir (tekrar çalıştırınca çoğalmaz).
insert into public.offers (product_id, store_id, price, currency, url, checked_at, source, is_demo)
select v.product_id::uuid, s.id, v.price, 'TRY', 'https://' || s.domain || '/urun/' || v.slug,
       now() - make_interval(hours => v.hours), 'demo-seed', true
from (values
  ('fa807571-5d42-5c4a-bedf-80202cf07ef6', 'demo-a.altivia.local', 289.00, 'lale-mat-ruj', 4),
  ('fa807571-5d42-5c4a-bedf-80202cf07ef6', 'demo-b.altivia.local', 319.00, 'lale-mat-ruj', 20),
  ('fa807571-5d42-5c4a-bedf-80202cf07ef6', 'demo-c.altivia.local', 299.00, 'lale-mat-ruj', 50),
  ('f6bfa7ac-53ef-5e32-b85d-0c176d73c39e', 'demo-a.altivia.local', 749.00, 'nehir-uzun-sureli-fondoten', 6),
  ('f6bfa7ac-53ef-5e32-b85d-0c176d73c39e', 'demo-c.altivia.local', 799.00, 'nehir-uzun-sureli-fondoten', 30),
  ('9af75b42-dd5b-537f-aad7-5a537525620d', 'demo-b.altivia.local', 349.00, 'ayla-hacim-maskara', 8),
  ('9af75b42-dd5b-537f-aad7-5a537525620d', 'demo-c.altivia.local', 369.00, 'ayla-hacim-maskara', 26),
  ('128ad8b6-8c55-5602-b40d-d2a1f8cd587e', 'demo-a.altivia.local', 459.00, 'defne-bb-krem', 3),
  ('128ad8b6-8c55-5602-b40d-d2a1f8cd587e', 'demo-b.altivia.local', 489.00, 'defne-bb-krem', 40),
  ('caf72c57-063d-57c5-826a-1f98abef6c8b', 'demo-a.altivia.local', 599.00, 'sedef-far-paleti', 12),
  ('caf72c57-063d-57c5-826a-1f98abef6c8b', 'demo-c.altivia.local', 629.00, 'sedef-far-paleti', 60),
  ('1f6af729-984e-5e3f-a2bb-d96f591366a6', 'demo-a.altivia.local', 429.00, 'pura-nemlendirici-jel', 5),
  ('1f6af729-984e-5e3f-a2bb-d96f591366a6', 'demo-b.altivia.local', 449.00, 'pura-nemlendirici-jel', 22),
  ('16f4d41b-e74a-5f19-bc27-31b1611022c4', 'demo-a.altivia.local', 549.00, 'gunesli-spf-50-krem', 2),
  ('16f4d41b-e74a-5f19-bc27-31b1611022c4', 'demo-b.altivia.local', 579.00, 'gunesli-spf-50-krem', 18),
  ('16f4d41b-e74a-5f19-bc27-31b1611022c4', 'demo-c.altivia.local', 559.00, 'gunesli-spf-50-krem', 45),
  ('8fdd04c9-50af-53c6-a95f-ee2c15dd99ce', 'demo-b.altivia.local', 649.00, 'kadife-bariyer-krem', 7),
  ('8fdd04c9-50af-53c6-a95f-ee2c15dd99ce', 'demo-c.altivia.local', 689.00, 'kadife-bariyer-krem', 35),
  ('cee138fe-7a7a-57f8-9a93-4bd1a6614539', 'demo-a.altivia.local', 379.00, 'ferah-spf-30-gunluk-krem', 9),
  ('cee138fe-7a7a-57f8-9a93-4bd1a6614539', 'demo-c.altivia.local', 399.00, 'ferah-spf-30-gunluk-krem', 28),
  ('ca423910-4777-56e2-badc-65459f45bfbe', 'demo-a.altivia.local', 259.00, 'ari-arindirici-tonik', 10),
  ('ca423910-4777-56e2-badc-65459f45bfbe', 'demo-b.altivia.local', 279.00, 'ari-arindirici-tonik', 55),
  ('55c2f83f-5131-53f0-9997-015c97991c58', 'demo-b.altivia.local', 699.00, 'isilti-c-vitamini-serum', 4),
  ('55c2f83f-5131-53f0-9997-015c97991c58', 'demo-c.altivia.local', 749.00, 'isilti-c-vitamini-serum', 70),
  ('8ea84f7d-6a40-54b3-911a-6822d473f98f', 'demo-a.altivia.local', 349.00, 'pamukkale-basic-tisort', 6),
  ('8ea84f7d-6a40-54b3-911a-6822d473f98f', 'demo-b.altivia.local', 379.00, 'pamukkale-basic-tisort', 24),
  ('b4fb8e4a-05bc-5c12-a077-e635856e7302', 'demo-b.altivia.local', 799.00, 'ruzgar-oversize-sweatshirt', 5),
  ('b4fb8e4a-05bc-5c12-a077-e635856e7302', 'demo-c.altivia.local', 849.00, 'ruzgar-oversize-sweatshirt', 30),
  ('c1a5ac59-bef2-5596-871f-818f72154831', 'demo-a.altivia.local', 1199.00, 'kervan-keten-gomlek', 8),
  ('c1a5ac59-bef2-5596-871f-818f72154831', 'demo-c.altivia.local', 1249.00, 'kervan-keten-gomlek', 48),
  ('085212be-67d4-56ea-8128-b0d36aa352c8', 'demo-a.altivia.local', 3499.00, 'atlas-yun-kaban', 3),
  ('085212be-67d4-56ea-8128-b0d36aa352c8', 'demo-b.altivia.local', 3699.00, 'atlas-yun-kaban', 20),
  ('273f91b4-5f57-56e3-8a53-c8b44fbae6bd', 'demo-b.altivia.local', 299.00, 'kosucu-dry-fit-tisort', 2),
  ('273f91b4-5f57-56e3-8a53-c8b44fbae6bd', 'demo-c.altivia.local', 329.00, 'kosucu-dry-fit-tisort', 36),
  ('98f75d47-5d1b-51e6-ad79-122262645c64', 'demo-a.altivia.local', 999.00, 'liman-slim-fit-pantolon', 7),
  ('98f75d47-5d1b-51e6-ad79-122262645c64', 'demo-c.altivia.local', 1049.00, 'liman-slim-fit-pantolon', 26),
  ('86f97ab3-7be5-5e6a-8c2a-5b94089ed054', 'demo-a.altivia.local', 2799.00, 'hizli-kosu-r1', 5),
  ('86f97ab3-7be5-5e6a-8c2a-5b94089ed054', 'demo-b.altivia.local', 2899.00, 'hizli-kosu-r1', 30),
  ('04f1b220-bac3-5313-b10d-0bfc5542d8b4', 'demo-b.altivia.local', 4299.00, 'patika-su-gecirmez-bot', 4),
  ('04f1b220-bac3-5313-b10d-0bfc5542d8b4', 'demo-c.altivia.local', 4499.00, 'patika-su-gecirmez-bot', 40),
  ('34a15678-0099-58dd-98e8-10f4c3689886', 'demo-a.altivia.local', 1599.00, 'sehir-gunluk-sneaker', 3),
  ('34a15678-0099-58dd-98e8-10f4c3689886', 'demo-c.altivia.local', 1699.00, 'sehir-gunluk-sneaker', 22),
  ('89eb46d2-5b12-5b8b-888d-4602fe2ca1d6', 'demo-a.altivia.local', 2499.00, 'ofis-klasik-deri-ayakkabi', 9),
  ('89eb46d2-5b12-5b8b-888d-4602fe2ca1d6', 'demo-b.altivia.local', 2599.00, 'ofis-klasik-deri-ayakkabi', 50),
  ('5f863b8e-c045-5b4c-b36c-e957f205eda6', 'demo-b.altivia.local', 3899.00, 'doga-trekking-ayakkabisi', 6),
  ('5f863b8e-c045-5b4c-b36c-e957f205eda6', 'demo-c.altivia.local', 3999.00, 'doga-trekking-ayakkabisi', 28),
  ('80f334f9-e082-5b4b-bf9a-fefc383e3ae1', 'demo-a.altivia.local', 1899.00, 'esinti-orgu-spor-ayakkabi', 2),
  ('80f334f9-e082-5b4b-bf9a-fefc383e3ae1', 'demo-c.altivia.local', 1999.00, 'esinti-orgu-spor-ayakkabi', 34)
) as v(product_id, domain, price, slug, hours)
join public.stores s on s.domain = v.domain
where not exists (
  select 1 from public.offers o where o.product_id = v.product_id::uuid and o.store_id = s.id
);
