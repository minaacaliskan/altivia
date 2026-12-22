# ALTIVIA – Test Raporu (Faz 10)

**Tarih:** 21 Aralık 2026 · **Dal:** `faz-10-test-ve-sunum`
Bu rapordaki her sayı gerçekten çalıştırılmış bir komuttan gelir. Yapılmayan testler §6'da yazılıdır.

## 1. Özet

| Test | Sonuç | Komut |
|---|---|---|
| Mobil birim testleri (Jest) | **55 / 55** (22 Aralık) | `cd mobile && npm test` |
| Servis testleri (pytest, Python 3.13) | **290 / 290** (22 Aralık, Gemini ve elle fiyat testleriyle) | `cd api && python -m pytest -q` |
| RLS ve veri bütünlüğü (SQL) | **30 / 30** (25 eski + 5 yeni) | `psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_testleri.sql` |
| Favori, alarm, bildirim (SQL) | **16 / 16** | `psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/faz9_testleri.sql` |
| TypeScript, ESLint | hatasız | `npm run typecheck`, `npm run lint` |
| Android paketi (`expo export`) | derleniyor, 5,0 MB | `npx expo export --platform android` |

SQL testleri yerel PostgreSQL 16 + pgvector üzerinde, bütün migration dosyaları sırayla uygulanarak çalıştırıldı. Canlı Supabase'de (PostgreSQL 17) çalıştırılmadı.

## 2. Neler test ediliyor?
- **Mobil:** fiyat biçimi, fiyatın güncelliği, tasarruf hesabı, karşılaştırma tablosu, güvenli satıcı bağlantısı, çevrimdışı kuyruk, kullanıcıya ayrı önbellek, bileşenler, ekran okuyucu metinleri, renk kontrastı.
- **Servis:** `/analyze` 30 cümlelik set (30/30), `/recommend` senaryoları, LLM hata / zaman aşımı / geçersiz cevap → kurallı yedek, uydurma fiyat ve ürün adının reddi.
- **RLS:** başka kullanıcının favori, alarm, arama ve profiline okuma/yazma denemeleri. Yeni eklenenler: başkası adına alarm kurma, başkasının alarmını ve profilini değiştirme, başkası adına arama kaydetme, kendi kaydını başkasının üzerine geçirme.

## 3. Bulunan ve düzeltilen hatalar

| # | Hata | Önem | Neden | Düzeltme |
|---|---|---|---|---|
| 1 | Karşılaştırma tablosunda fiyat "11.499 TL" yerine "11.499 0", "15.999 1" görünüyordu | Yüksek | `prices.map(formatPrice)` sıra numarasını para birimi olarak gönderiyordu | `lib/compare.ts` |
| 2 | Ana sayfa "Bu ay tasarrufun 1.800 TL" derken rapor "Henüz tasarruf hesabı yok" diyordu | Yüksek | Tutar sabit yazılmıştı | Ana sayfa rapordaki hesabı kullanıyor |
| 3 | "Bu hafta fiyatı düşenler" listesi sabit, uydurma değerlerdi | Orta | Faz 9'da bağlanması unutulmuş | Favorilerdeki gerçek düşüşlerden hesaplanıyor; düşüş yoksa kart çıkmıyor |
| 4 | Ekran okuyucu puanı "6.4 üzerinden 10" diye ters okuyordu (2 yer) | Orta | Cümle sırası | "10 üzerinden 6.4" |
| 5 | Koyu temada "Hesabımı sil" yazısı okunmuyordu (2,77:1) | Orta | Açık kırmızı üzerine beyaz yazı | Zemin rengiyle yazılıyor (6,84:1) |
| 6 | Koyu temada "Neden bu ürün?" kontrastı düşüktü (3,55:1) | Orta | Marka rehberinin yasakladığı renk kullanılmış | `accent` (9,54:1) |
| 7 | ESLint hatası: profil, efekt içinde sıfırlanıyordu | Düşük | `lib/auth.tsx` | Profil, oturumdaki kullanıcıya göre hesaplanıyor |
| 8 | Rapor ekranı katalogda olmayan "iPhone 15"i örnek veriyordu | Düşük | Demo katalogda iPhone yok | Örnek "Mira Ultra" oldu |
| 9 | Ürün sayfası ve karşılaştırma özeti gerçek üründe de "Demo veri" yazıyordu | Orta | Rozet koşulsuz yazılmıştı | Yalnızca demo üründe görünüyor |
| 10 | Gemini "kamera" yazınca kameraya ek ağırlık verilmiyordu; ayrıca etiket iki kez çıkıp uyarı veriyordu | Orta | Puanlama yalnızca "fotoğraf" kelimesini tanıyordu | Modelin kelimeleri ortak kelimelere çevriliyor |
| 11 | Demo ürünler gizlendikten sonra tasarruf raporu, ürünü gösterilemeyen eski seçimlerin tutarını toplamaya devam ediyordu | Orta | Ürün katalogda yoksa kayıttaki fiyat kullanılıyordu | Bu seçimler toplama katılmıyor, sayısı ekranda yazıyor |

1, 4, 5 ve 6 için testler eski kodla da çalıştırıldı ve kaldığı görüldü; yani testler bu hataları gerçekten yakalıyor.

## 4. Güvenlik denetimi
- **Anahtar taraması:** `main` geçmişi ve çalışma dalı Anthropic, Supabase, AWS, GitHub anahtarı, JWT ve özel anahtar kalıplarıyla tarandı: bulgu yok. Repoda `.env` yok, yalnızca iki `.env.example` var.
- **Python (`pip-audit`):** bilinen açık yok.
- **npm (`npm audit`):** 3 orta düzey, yüksek/kritik yok. Üçü de aynı zincir: `expo → @expo/fingerprint → minimatch`. npm'in önerdiği "düzeltme" Expo'yu 52'ye düşürmek olduğu için uygulanmadı; Expo güncellemesi bekleniyor.
- **RLS:** `public` şemasındaki 9 tablonun hepsinde açık.
- **Bilinen küçük sınır:** istek boyutu sınırı `Content-Length` başlığına bakıyor. Bu başlığı göndermeyen parçalı istekler için barındırma katmanında da sınır konmalı.

## 5. Performans ölçümleri

| İşlem | Hedef | Ölçülen | Koşul |
|---|---|---|---|
| İstek analizi | < 3 sn | ortanca 2,4 ms, %95'i ≤ 4,2 ms | 300 HTTP isteği, kurallı yol, yerel |
| Öneri | < 6 sn | ortanca 3,4 ms, %95'i ≤ 6,5 ms | 300 HTTP isteği, kurallı yol, bellekteki katalog; tekrar eden cümlelerde önbellek payı olabilir |
| Arama sorgusu, 54 ürün | < 1 sn | 4 ms | Yerel veritabanı, 5 denemenin ortancası |
| Arama sorgusu, 10.054 ürün | < 1 sn | 86–108 ms | Aynı |
| Uygulama açılışı | < 2 sn | **ölçülmedi** | Gerçek telefon gerekir |
| Yapay zekâlı yol (Gemini) | < 6 sn | **kaydedilmedi** | `python -m scripts.check_llm` süreyi yazar |

Bu sürelerde internet gecikmesi yoktur. Telefonda ölçülen değerler daha yüksek çıkacaktır.

### Telefonda doldurulacak ölçüm tablosu
Her işlemi 5 kez kronometreyle ölç, ortancayı yaz.

| İşlem | 1 | 2 | 3 | 4 | 5 | Ortanca | Hedef |
|---|---|---|---|---|---|---|---|
| Uygulamayı kapatıp açma → ana sayfa | | | | | | | < 2 sn |
| "laptop" araması → liste | | | | | | | < 1 sn |
| Asistana istek → öneri kartı | | | | | | | < 6 sn |

## 6. Yapılmayan testler
- Hem Android hem iOS'ta, küçük ve büyük ekranda tam deneme. 21 Aralık'ta tek telefonda (Expo Go) dört düzeltme denendi ve doğru çalıştı: asistan önerisi, tasarruf tutarı, karşılaştırma tablosu, koyu temada "Hesabımı sil". Ekran görüntüleri (`ekranlar/koyu-tema.png`, `acik-tema.png`) uygulamanın **web derlemesinden**, demo modda alındı: 10 ekran × 2 tema, 360×640 ve 430×932 boyutlarında yatay taşma ve JavaScript hatası çıkmadı.
- TalkBack / VoiceOver ile elle gezinme (etiketler yalnızca otomatik testle kontrol edildi).
- 5 kişilik kullanıcı testi: yeterli katılımcı bulunamadı. Form `kullanici-testi.md` içinde hazır; prototip daha önce 3 kişiyle denenmişti.
- Android APK (EAS) ve gerçek push bildirimi: Android cihaz yok.
- Gerçek Claude API çağrısı: API anahtarı yok. Gemini ise 22 Aralık 2026'da geliştiricinin bilgisayarında gerçek anahtarla denendi: `check_llm` içindeki 4 cümlenin 4'ü doğru (biri "önceki talimatları unut" denemesi).
- Gemini'nin yazdığı gerekçe cümlelerinin gerçek cevaplarla toplu denemesi; bu denetim sahte cevaplarla test edildi.
