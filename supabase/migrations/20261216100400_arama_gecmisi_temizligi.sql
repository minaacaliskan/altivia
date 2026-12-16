-- Faz 4 · Arama geçmişi 90 gün sonra silinir (KVKK). pg_cron yoksa (ör. yerel test) sessizce atlanır.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('arama-gecmisi-temizligi', '0 3 * * *', 'select public.purge_old_searches()');
  else
    raise notice 'pg_cron bulunamadı: arama geçmişi temizliği zamanlanmadı (Supabase panelinde Database → Extensions → pg_cron)';
  end if;
end $$;
