# Faz 4 – Veritabanı ve Kullanıcı İşlemleri

**Amaç:** Supabase'de veritabanını kurmak; kayıt, giriş, profil ve hesap silme işlemlerini çalıştırmak.
**Süre:** 1 hafta · **Durum:** ✅ Tamamlandı (16 Aralık 2026) · yalnızca "Şifremi unuttum" telefonda son denemesi devredildi
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `02-performans-hiz.mdc`

## TODO – Veritabanı (Supabase / PostgreSQL 17)
- [x] Supabase projesi oluştur (bölge: Avrupa – Frankfurt)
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
- [x] E-posta + şifre ile kayıt / giriş (Supabase Auth)
- [x] Oturumu `expo-secure-store` ile sakla; uygulama açılınca otomatik giriş
- [ ] Şifremi unuttum akışı — kod hazır (mail bağlantısı + bağlantıyı yapıştırma yedek yolu); telefonda son deneme devredildi
- [x] Profil: varsayılan bütçe, ilgi alanı kategorileri, tema (KVKK gereği ad tutulmaz – bkz. `docs/analiz/04-veri-modeli.md`)
- [x] **Hesabı sil** (KVKK) ve çıkış yap

## Yapılanlar ve notlar (16 Aralık 2026)
- **Dosyalar:** `supabase/migrations/` (6 dosya: katalog, kullanıcı tabloları, RLS, `search_products` RPC, 90 gün temizliği, Data API izinleri), `supabase/seed.sql` (31 ürün, 3 demo satıcı, 68 teklif; `mobile/mocks/products.ts`'ten üretildi), `supabase/tests/rls_testleri.sql`.
- **Test:** 25 RLS/bütünlük testi yerel PostgreSQL 16'da geçti (başka kullanıcının favorisi → boş; anon yazamaz; hesap silinince kayıtlar gider; teklif linki mağaza alan adına bağlı).
  Yerel ortamda pgvector yoktu; gerçek Supabase'e `db push` hatasız geçti (pgvector + HNSW dahil).
- **Veri modeline eklenenler (onay bekliyor):** `products.summary` (liste kartındaki tek cümle; mock'ta vardı), `offers.url` için alan adı denetimi (tetikleyici), `search_products` RPC.
- **F/P puanı** (`score`) veritabanına yazılmadı; Faz 7'de hesaplanacak. O zamana kadar mobilde mock puanı kullanılır.
- **Mobil:** `lib/supabase.ts` (oturum `expo-secure-store`'da, parçalı; gizli anahtar yanlışlıkla konursa uygulama açılmaz), `lib/auth.tsx` (kayıt, giriş, çıkış, şifre sıfırlama, profil), `lib/catalog.ts` + `CatalogGate` (katalog 20'şer sayfa, 2 sorgu; ulaşılamazsa demo veri + bildirim), favori ve alarmlar giriş yapınca Supabase'e yazılır (misafirde bellekte), `app/giris.tsx`, `app/(tabs)/profil.tsx` (bütçe, ilgi alanları, tema, çıkış, hesabı sil).
- **Yeni kütüphaneler (tam sürüm sabit):** `@supabase/supabase-js 2.120.1`, `expo-secure-store 58.0.4`, `react-native-url-polyfill 4.0.0` (kullanıcı onayladı: "kendin yapman gereken her şeyi yap").
- **Hesap silme:** `supabase/functions/delete-account/index.ts` (Edge Function; service_role yalnızca sunucuda). Yüklendi ve telefonda denendi: kullanıcı ve tüm kayıtları silindi.
- **Doğrulama:** `tsc --noEmit` ve `expo lint` hatasız; `expo export --platform android` paketleme başarılı.
- **Gerçek projeyle deneme (iPhone, Expo Go, 16 Aralık 2026):** kayıt ✅ · katalog Supabase'ten ✅ · favori uygulama kapatılıp açılınca duruyor ✅ · otomatik giriş ✅ · bütçe/kategori/tema çıkış-giriş sonrası duruyor ✅ · hesabı sil → Users listesi boş ✅.
- **Karşılaşılan sorun:** Yeni Supabase projesinde tablolar `anon`/`authenticated` rollerine otomatik açılmadı → katalog okunamadı, uygulama demo veriye düştü. `20261216100500_api_izinleri.sql` ile izinler açıkça verildi.

### Supabase kurulumu (yapılanlar – tekrar gerekirse)
- Proje: `altivia`, bölge Frankfurt, "Data API + Connection String", public şema. Bilgiler `mobile/.env` içinde (repoda yok; örnek `mobile/.env.example`).
- Supabase CLI 3.x komutları varsayılan olarak **yerel** veritabanına gider; buluttaki proje için `--remote` gerekir:
  `npx supabase login` → `npx supabase link --project-ref <kod>` → `npx supabase db push --remote --include-seed`
- Fonksiyon: `npx supabase functions deploy delete-account --project-ref <kod> --use-api`
- Authentication → Sign In / Providers → Email → **Confirm email kapalı** (geliştirme için).
- **E-posta kodu:** Şifre sıfırlama ve (açıksa) kayıt doğrulaması, bağlantı yerine e-postadaki koda dayanır (Expo Go'da derin bağlantı gerektirmesin diye). Şablona `{{ .Token }}` eklemek **özel SMTP** gerektiriyor (ücretsiz Supabase e-postası şablon düzenlemeye izin vermiyor, saatte birkaç mail ve çoğunlukla yalnızca proje ekibine gider).
- **Devreden:**
  - [ ] "Şifremi unuttum"u telefonda dene: Şifremi unuttum → maildeki bağlantıyı kopyala → uygulamaya yapıştır → yeni şifre
  - [ ] Yönlendirme: Redirect URLs'teki `exp://**` Expo Go adresiyle (ör. `exp://172.20.10.2:8081/--/sifre-yenile`) eşleşmedi, mail `localhost:3000`'e gitti. Adresi birebir ekleyip dene; ekranda geliştirici notu olarak görünür (`__DEV__`).
  - [ ] Özel SMTP (ör. Resend): saatte birkaç mail sınırı ve "yalnızca proje ekibine" kısıtı için; yayından önce şart
  - [ ] Yayından önce (Faz 10) "Confirm email" aç
  - [x] Çevrimdışı algılama (`@react-native-community/netinfo` 12.0.1, kullanıcı onayıyla, 19 Aralık 2026): üstte "Çevrimdışısın" şeridi; asistan istek atmadan haber veriyor; arama hata ekranı çevrimdışıyken farklı mesaj gösteriyor. Telefonda uçak moduyla denendi ✓ (19 Aralık).
  - [ ] Süre ölçümleri (açılış, katalog yükleme) saniye olarak – Faz 10 test planına

## Teslim çıktısı
- Gerçek kullanıcıyla giriş yapılan, verileri Supabase'den gelen uygulama

## 4 İlke Kontrolü
- [x] **Güvenlik:** RLS testleri geçti; mobilde sadece anon key var; şifreler Supabase'de hash'li
- [x] **Performans:** Sorgular sadece gereken sütunları çekiyor; sayfalama 20'şer
- [x] **UX:** Giriş hataları Türkçe ve anlaşılır (kural: en az 10 karakter, 1 büyük harf, 1 rakam; Faz 3'te belirlendi)
- [x] **Tasarım:** Form alanları, hata durumları ve butonlar tasarım sistemine uygun
