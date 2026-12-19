# supabase/

Veritabanı migration ve seed dosyaları: PostgreSQL 17 + pgvector 0.8, RLS politikaları.

- `migrations/` – tablolar, RLS, `search_products` ve `list_brands` RPC'leri (sırayla uygulanır; Faz 5: `20261217100000_faz5_arama.sql`; Faz 8: `20261220100000_faz8_veri_kaynaklari.sql` → kaynak durumu, `source_runs`, `data_sources` görünümü, kaynağa göre "eski fiyat"; `20261220100100_faz8_yeni_kategoriler.sql` → Makyaj, Cilt bakımı, Giyim, Ayakkabı + demo ürünler)
- `seed.sql` – demo veri (`is_demo = true`); yalnızca boş veritabanına, bir kez
- `tests/rls_testleri.sql` – güvenlik testleri; sonunda geri alınır
- `functions/delete-account/` – hesap silme (Edge Function, service_role yalnızca burada)

Kurulum adımları için Faz 4 notlarına bak: `docs/roadmap/faz-4.md`.
