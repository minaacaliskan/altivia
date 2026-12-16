# Faz 4 – Veritabanı ve Kullanıcı İşlemleri

**Amaç:** Supabase'de veritabanını kurmak; kayıt, giriş, profil ve hesap silme işlemlerini çalıştırmak.
**Süre:** 1 hafta · **Durum:** 🟡 Devam ediyor (veritabanı kodu hazır; Supabase projesi ve mobil giriş bekliyor)
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `02-performans-hiz.mdc`

## TODO – Veritabanı (Supabase / PostgreSQL 17)
- [ ] Supabase projesi oluştur (bölge: Avrupa – Frankfurt)
- [x] Supabase CLI ile `supabase/migrations/` klasöründe tablo dosyaları
- [x] Tablolar: `profiles`, `categories`, `products`, `stores`, `offers`, `favorites`, `price_alerts`, `searches`
- [x] `offers`: `price`, `currency`, `url`, `checked_at`, `source`, `is_demo` (zorunlu alanlar)
- [x] İndeksler: `products(category_id)`, `offers(product_id, checked_at desc)`
- [x] `pgvector` eklentisini etkinleştir; `products.embedding vector(384)` sütunu
- [x] Demo verileri `seed.sql` ile yükle (`is_demo = true`)

## TODO – Güvenlik kuralları
- [x] Tüm tablolarda **RLS açık**
- [x] `favorites`, `price_alerts`, `searches`: sadece `auth.uid() = user_id` okuyup yazabilir
- [x] `products`, `stores`, `offers`: herkes okur, yalnızca sunucu (service role) yazar
- [x] RLS testleri: başka kullanıcının favorisini okumaya çalış → boş dönmeli

## TODO – Kullanıcı işlemleri (mobil)
- [ ] E-posta + şifre ile kayıt / giriş (Supabase Auth)
- [ ] Oturumu `expo-secure-store` ile sakla; uygulama açılınca otomatik giriş
- [ ] Şifremi unuttum akışı
- [ ] Profil: varsayılan bütçe, ilgi alanı kategorileri, tema (KVKK gereği ad tutulmaz – bkz. `docs/analiz/04-veri-modeli.md`)
- [ ] **Hesabı sil** (KVKK) ve çıkış yap

## Yapılanlar ve notlar (16 Aralık 2026)
- **Dosyalar:** `supabase/migrations/` (5 dosya: katalog, kullanıcı tabloları, RLS, `search_products` RPC, 90 gün temizliği), `supabase/seed.sql` (31 ürün, 3 demo satıcı, 68 teklif; `mobile/mocks/products.ts`'ten üretildi), `supabase/tests/rls_testleri.sql`.
- **Test:** 25 RLS/bütünlük testi yerel PostgreSQL 16'da geçti (başka kullanıcının favorisi → boş; anon yazamaz; hesap silinince kayıtlar gider; teklif linki mağaza alan adına bağlı).
  Yerel ortamda **pgvector yoktu**: `embedding` sütunu ve HNSW indeksi gerçek Supabase'de ilk `db push`ta doğrulanmalı. `auth` şeması yerel testte taklit edildi.
- **Veri modeline eklenenler (onay bekliyor):** `products.summary` (liste kartındaki tek cümle; mock'ta vardı), `offers.url` için alan adı denetimi (tetikleyici), `search_products` RPC.
- **F/P puanı** (`score`) veritabanına yazılmadı; Faz 7'de hesaplanacak. O zamana kadar mobilde mock puanı kullanılır.
- **Henüz yapılmadı:** Supabase projesi (hesap sahibi açmalı), mobil kayıt/giriş/profil/hesap silme (yeni kütüphane onayı bekliyor: `@supabase/supabase-js`, `expo-secure-store`).

## Teslim çıktısı
- Gerçek kullanıcıyla giriş yapılan, verileri Supabase'den gelen uygulama

## 4 İlke Kontrolü
- [ ] **Güvenlik:** RLS testleri geçti; mobilde sadece anon key var; şifreler Supabase'de hash'li
- [ ] **Performans:** Sorgular sadece gereken sütunları çekiyor; sayfalama 20'şer
- [ ] **UX:** Giriş hataları Türkçe ve anlaşılır ("Şifre en az 8 karakter olmalı")
- [ ] **Tasarım:** Form alanları, hata durumları ve butonlar tasarım sistemine uygun
