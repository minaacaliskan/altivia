# Faz 4 – Veritabanı ve Kullanıcı İşlemleri

**Amaç:** Supabase'de veritabanını kurmak; kayıt, giriş, profil ve hesap silme işlemlerini çalıştırmak.
**Süre:** 1 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `02-performans-hiz.mdc`

## TODO – Veritabanı (Supabase / PostgreSQL 17)
- [ ] Supabase projesi oluştur (bölge: Avrupa – Frankfurt)
- [ ] Supabase CLI ile `supabase/migrations/` klasöründe tablo dosyaları
- [ ] Tablolar: `profiles`, `categories`, `products`, `stores`, `offers`, `favorites`, `price_alerts`, `searches`
- [ ] `offers`: `price`, `currency`, `url`, `checked_at`, `source`, `is_demo` (zorunlu alanlar)
- [ ] İndeksler: `products(category_id)`, `offers(product_id, checked_at desc)`
- [ ] `pgvector` eklentisini etkinleştir; `products.embedding vector(384)` sütunu
- [ ] Demo verileri `seed.sql` ile yükle (`is_demo = true`)

## TODO – Güvenlik kuralları
- [ ] Tüm tablolarda **RLS açık**
- [ ] `favorites`, `price_alerts`, `searches`: sadece `auth.uid() = user_id` okuyup yazabilir
- [ ] `products`, `stores`, `offers`: herkes okur, yalnızca sunucu (service role) yazar
- [ ] RLS testleri: başka kullanıcının favorisini okumaya çalış → boş dönmeli

## TODO – Kullanıcı işlemleri (mobil)
- [ ] E-posta + şifre ile kayıt / giriş (Supabase Auth)
- [ ] Oturumu `expo-secure-store` ile sakla; uygulama açılınca otomatik giriş
- [ ] Şifremi unuttum akışı
- [ ] Profil: varsayılan bütçe, ilgi alanı kategorileri, tema (KVKK gereği ad tutulmaz – bkz. `docs/analiz/04-veri-modeli.md`)
- [ ] **Hesabı sil** (KVKK) ve çıkış yap

## Teslim çıktısı
- Gerçek kullanıcıyla giriş yapılan, verileri Supabase'den gelen uygulama

## 4 İlke Kontrolü
- [ ] **Güvenlik:** RLS testleri geçti; mobilde sadece anon key var; şifreler Supabase'de hash'li
- [ ] **Performans:** Sorgular sadece gereken sütunları çekiyor; sayfalama 20'şer
- [ ] **UX:** Giriş hataları Türkçe ve anlaşılır ("Şifre en az 8 karakter olmalı")
- [ ] **Tasarım:** Form alanları, hata durumları ve butonlar tasarım sistemine uygun
