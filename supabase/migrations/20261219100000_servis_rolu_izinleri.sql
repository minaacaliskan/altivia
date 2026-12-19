-- Faz 7 · Sunucu (service_role) için katalog izinleri.
-- Neden: API sunucusu öneri ve referans ürün aramasını service_role anahtarıyla yapar. Önceki izin dosyası
-- (20261216100500) okuma iznini yalnızca anon/authenticated rollerine veriyordu; service_role "permission denied
-- for view current_offers" hatası alıyordu (telefonda bulundu, 19 Aralık 2026).
-- Yalnızca katalog tabloları: kullanıcı tablolarına (profil, favori, alarm, arama geçmişi) izin VERİLMEZ.

grant usage on schema public to service_role;

grant select on public.categories, public.products, public.stores, public.offers, public.current_offers
  to service_role;

-- Embedding arka plan işi (api/scripts/embed_products.py) yalnızca bu sütunu yazar.
grant update (embedding, updated_at) on public.products to service_role;
