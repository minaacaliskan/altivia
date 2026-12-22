-- Faz 10 · Elle kontrol edilen gerçek fiyatlar için kaynak türü: 'manual'.
-- Bir kişi fiyatı mağazanın sayfasında görüp yazar; program siteden veri çekmez. Tekrar çalıştırılabilir.
alter table public.stores drop constraint if exists stores_source_type_check;
alter table public.stores add constraint stores_source_type_check
  check (source_type in ('api', 'affiliate', 'feed', 'manual', 'demo'));
