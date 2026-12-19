-- Faz 8 · Veri kaynakları: kaynak durumu, çalışma kaydı, kaynağa göre "eski fiyat" kuralı.
-- Bkz. docs/roadmap/faz-8.md ve docs/analiz/08-veri-kaynaklari.md
-- Tekrar çalıştırılabilir (if not exists / create or replace) — SQL Editor'de elle uygulanabilir.

-- ------------------------------------------------------------------ stores
-- Her mağaza = bir veri kaynağı. Fiyat güncelleme işi (api/scripts/update_prices.py) son durumu buraya yazar.
alter table public.stores add column if not exists stale_after      interval not null default interval '24 hours';
alter table public.stores add column if not exists last_run_at      timestamptz;
alter table public.stores add column if not exists last_success_at  timestamptz;
alter table public.stores add column if not exists last_status      text;
alter table public.stores add column if not exists terms_url        text;
alter table public.stores add column if not exists terms_checked_on date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'stores_last_status_check') then
    alter table public.stores add constraint stores_last_status_check
      check (last_status in ('ok', 'partial', 'error'));
  end if;
end $$;

-- Demo mağazalar eski davranışı korur: 7 günden eski fiyat "eski". Canlı kaynaklarda varsayılan 24 saat
-- (6 saatte bir güncelleme → 4 tur kaçırılırsa fiyat artık güncel sayılmaz).
update public.stores set stale_after = interval '7 days' where source_type = 'demo';

-- ------------------------------------------------------------- source_runs
-- Her güncelleme turunun kaydı (hata ayıklama ve "kaynak istek sınırına uyuldu mu" kontrolü için).
-- Yalnızca sunucu okur/yazar; istemci rollerine hiç açılmaz (hata metinleri iç bilgidir).
create table if not exists public.source_runs (
  id             bigint generated always as identity primary key,
  store_id       uuid not null references public.stores (id) on delete cascade,
  source         text not null,
  started_at     timestamptz not null default now(),
  finished_at    timestamptz,
  status         text not null default 'running' check (status in ('running', 'ok', 'partial', 'error')),
  requests       int not null default 0,
  offers_written int not null default 0,
  unmatched      int not null default 0,
  error          text check (char_length(error) <= 500)
);
create index if not exists source_runs_store_started_idx on public.source_runs (store_id, started_at desc);

alter table public.source_runs enable row level security;
revoke all on public.source_runs from anon, authenticated;

-- ---------------------------------------------------------- current_offers
-- Aynı sütunlar; yalnızca is_stale kuralı değişti:
--   (1) fiyat, mağazanın stale_after süresinden eskiyse, ya da
--   (2) mağazanın son güncelleme turu HATA verdiyse ve bu fiyat o turdan önceyse
-- "güncel olmayabilir" sayılır. Eski fiyat silinmez (ekleme-yalnızca fiyat geçmişi).
create or replace view public.current_offers
with (security_invoker = true) as
select distinct on (o.product_id, o.store_id)
  o.id, o.product_id, o.store_id, s.name as store_name,
  o.price, o.currency, o.url, o.checked_at, o.source, o.is_demo, o.in_stock,
  (
    o.checked_at < now() - s.stale_after
    or (s.last_status = 'error' and s.last_run_at is not null and o.checked_at < s.last_run_at)
  ) as is_stale
from public.offers o
join public.stores s on s.id = o.store_id and s.is_active
order by o.product_id, o.store_id, o.checked_at desc;

-- ------------------------------------------------------------ data_sources
-- Ayarlar ekranındaki "Veri kaynakları" listesi: kaynak adı, türü, son güncelleme, fiyat sayısı.
-- Hata metni gösterilmez, yalnızca durum (ok / partial / error).
create or replace view public.data_sources
with (security_invoker = true) as
select
  s.id as store_id,
  s.name,
  s.domain,
  s.source_type,
  (s.source_type = 'demo') as is_demo,
  s.last_run_at,
  s.last_success_at,
  s.last_status,
  s.terms_url,
  s.terms_checked_on,
  coalesce(c.offer_count, 0) as offer_count,
  c.last_checked_at,
  coalesce(c.stale_count, 0) as stale_count
from public.stores s
left join (
  select co.store_id,
         count(*)::int as offer_count,
         max(co.checked_at) as last_checked_at,
         count(*) filter (where co.is_stale)::int as stale_count
  from public.current_offers co
  group by co.store_id
) c on c.store_id = s.id
where s.is_active;

grant select on public.data_sources to anon, authenticated, service_role;

-- ------------------------------------------------------- service_role izinleri
-- Fiyat güncelleme işi yalnızca şunları yazabilir:
--   offers: yeni fiyat satırı ekler (güncellemez, silmez → fiyat geçmişi korunur)
--   stores: yalnızca durum sütunları
--   source_runs: çalışma kaydı
-- Ürün EKLEMEZ: eşleşmeyen kayıt kataloğa girmez (uydurma ürün yok), yalnızca sayılır.
grant insert on public.offers to service_role;
grant update (last_run_at, last_success_at, last_status) on public.stores to service_role;
grant select, insert, update on public.source_runs to service_role;
