# supabase/

Veritabanı migration ve seed dosyaları: PostgreSQL 17 + pgvector 0.8, RLS politikaları.

- `migrations/` – tablolar, RLS, `search_products` ve `list_brands` RPC'leri (sırayla uygulanır; Faz 5: `20261217100000_faz5_arama.sql`)
- `seed.sql` – demo veri (`is_demo = true`); yalnızca boş veritabanına, bir kez
- `tests/rls_testleri.sql` – güvenlik testleri; sonunda geri alınır
- `functions/delete-account/` – hesap silme (Edge Function, service_role yalnızca burada)

Kurulum adımları için Faz 4 notlarına bak: `docs/roadmap/faz-4.md`.
