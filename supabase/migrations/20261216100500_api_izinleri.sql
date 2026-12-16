-- Faz 4 · Data API izinleri açıkça verilir.
-- Yeni Supabase projelerinde public şemadaki tablolar anon/authenticated rollerine otomatik açılmayabilir;
-- o durumda uygulama kataloğu okuyamaz ve demo veriye düşer. İzinleri burada kesin olarak tanımlıyoruz.
-- RLS yine geçerlidir: bu izinler "hangi tabloya dokunabilir", RLS "hangi satırı görebilir" der.

grant usage on schema public to anon, authenticated;

-- Katalog: herkes yalnızca okur (yazma izni 100200 dosyasında geri alındı).
grant select on public.categories, public.products, public.stores, public.offers,
  public.current_offers to anon, authenticated;

-- Kullanıcı tabloları: yalnızca giriş yapmış kullanıcı; satırları RLS süzer.
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.favorites, public.price_alerts, public.searches
  to authenticated;

grant execute on function public.search_products(text, text, numeric, numeric, text, text, int)
  to anon, authenticated;
