# ALTIVIA – Claude için Proje Kuralları

Bu dosya Claude ile çalışırken bağlama eklenir. Ayrıntılı kurallar `.cursor/rules/` klasöründedir;
burada aynı kuralların özeti vardır.

## Proje
Türkçe, yapay zekâ destekli **mobil** alışveriş asistanı (Android + iOS).
`mobile/` Expo SDK 58 + React Native 0.88 + TypeScript 6.0 · `api/` Python 3.14 + FastAPI 0.168.0 ·
`supabase/` PostgreSQL 17 + pgvector 0.8 · LLM: Claude API.

## Çalışma şekli
- Geliştirici başlangıç seviyesinde: adım adım, sade Türkçe, her değişikliğin nedenini açıkla.
- Token dostu: sadece üzerinde çalışılan `docs/roadmap/faz-N.md` ve orada listelenen kural dosyalarını kullan.
- Yalnızca ilgili dosyaları değiştir; yeni kütüphane için önce onay iste.

## 4 ilke – öncelik sırasıyla
1. **Güvenlik:** LLM/servis anahtarları yalnızca sunucuda; mobilde sadece Supabase anon key; RLS her kullanıcı tablosunda; oturum `expo-secure-store`'da; girdi ≤ 500 karakter; LLM çıktısı şemayla doğrulanır ve veritabanıyla eşleşmeyen ürün/fiyat gösterilmez; veri yalnızca izinli kaynaklardan. → `.cursor/rules/01-guvenlik.mdc`
2. **Performans ve Hız:** Açılış < 2 sn, arama < 1 sn, öneri < 6 sn; sanallaştırılmış listeler; önbellek; arka plan işleri; sadece gereken sütunlar. → `02-performans-hiz.mdc`
3. **Kullanıcı Deneyimi:** Türkçe; asistan ne anladığını gösterir; her öneri gerekçeli; fiyatların kaynağı ve güncellik zamanı görünür; demo veri etiketli; tüm durumlar (boş/yükleniyor/hata/çevrimdışı) tasarlı; erişilebilir. → `03-kullanici-deneyimi.mdc`
4. **Front-End Tasarım Kalitesi:** Tek tasarım sistemi (`theme.ts`), tutarlı ALTIVIA kimliği, ortak bileşenler, WCAG AA, açık/koyu tema. → `04-tasarim-kalitesi.mdc`

## Bitirme kontrolü
TypeScript ve testler hatasız · Expo Go'da açılıyor · 4 ilke kontrol edildi · faz TODO'su işaretlendi · commit `faz-N: ...`.
