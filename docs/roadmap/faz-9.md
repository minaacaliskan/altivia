# Faz 9 – Favoriler, Fiyat Takibi ve Tasarruf Raporu

**Amaç:** Kullanıcının ürünleri kaydetmesi, fiyat düşüşünde bildirim alması ve tasarrufunu görmesi
(Özellikler 5.6, 5.7, 5.8).
**Süre:** 1 hafta · **Durum:** ✅ Tamamlandı (21 Aralık 2026) · Telefonda (Expo Go) denendi. Gerçek push bildirimi henüz denenmedi: Android'de Expo Go desteklemiyor, geliştirme derlemesi gerekir (aşağıda "Sonraki adım")
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/03-kullanici-deneyimi.mdc` + `04-tasarim-kalitesi.mdc`

## TODO – Favoriler
- [x] Favoriye ekle/çıkar (Supabase `favorites`, RLS'li); çevrimdışıyken yerel önbellek — `lib/localStore.ts` (AsyncStorage, hesap başına ayrı anahtar). Çevrimdışıyken yapılan değişiklik kuyruğa girer, bağlantı gelince sırayla gönderilir (`lib/AppState.tsx`); bekleyen değişiklik sayısı Favoriler ekranında yazar. Misafirin favorileri artık uygulama kapanınca silinmiyor (yalnızca bu cihazda)
- [x] Favoriler ekranı: güncel en düşük fiyat, son kontrol zamanı, değişim oku (↑ ↓) — ok, favoriye eklendiği andaki fiyata göre ("Favoriye eklediğinden beri 1.200 TL düştü ↓"). Bu fiyatı **veritabanı** yazar (tetikleyici), istemci uyduramaz. Hedefin altındaysa "✓ Hedef fiyatının altında" rozeti

## TODO – Fiyat takibi ve alarm
- [x] Ürün için hedef fiyat belirleme (`price_alerts`) — Faz 4'te vardı; alarm kurulan ürün artık favorilere de eklenir (takip edilen her şey tek ekranda)
- [x] Fiyat geçmişi grafiği (son 30 gün) – sadece desteklenen kaynaklarda — `price_history()` RPC (günlük en düşük, Türkiye saati) + `components/PriceHistoryChart.tsx` (ek kütüphane yok). Cihazdaki demo katalogda "geçmiş tutulmuyor", 2 günden az veride "henüz yeterli geçmiş yok" yazar; hedef fiyat kesik çizgiyle
- [x] `expo-notifications` ile bildirim izni (kullanıcı onayıyla) ve push token kaydı — izin yalnızca alarm kurulunca, önce nedeni anlatan pencereyle (`components/PushPermissionSheet.tsx`); "Şimdi değil" denirse o oturumda tekrar sorulmaz. Token `profiles.expo_push_token`'a (yalnızca Expo biçimi kabul edilir); çıkış yapınca silinir
- [x] Zamanlanmış kontrol: fiyat hedefin altına düşerse Expo Push ile bildirim — `api/scripts/check_alerts.py`; fiyat güncelleme işi fiyat yazınca otomatik çalıştırır, ayrıca tek başına zamanlanabilir. Eski ("güncel olmayabilir") fiyat bildirim tetiklemez
- [x] Bildirim sıklığı sınırı (aynı ürün için günde en fazla 1) — `claim_due_price_alerts()` 24 saat içinde bildirilmiş alarmı seçmez; iki iş aynı anda çalışsa da bir alarm bir kez sahiplenilir

## TODO – Tasarruf raporu
- [x] İncelenen ürün ile seçilen alternatif arasındaki fark → "olası tasarruf" — asistanda incelenen ürün varken öneri kartında **"Bunu seç"**; seçilen ürün favorilere "X yerine" bilgisiyle girer. Hesap güncel en düşük fiyatlarla (`lib/savings.ts`); ürün katalogda yoksa seçim toplama katılmaz, sayısı yazılır (Faz 10'da değişti)
- [x] Varsayımlar açıkça yazılır: "ürünler benzer ihtiyacı karşılıyorsa ve fiyatlar güncelse" — rapor ekranında "Nasıl hesaplandı?" + profil kartında
- [x] Toplam olası tasarruf özeti (profil ekranı) — Profil → Tasarruf raporu kartı; rapordaki eski demo aylık grafik kaldırıldı

## TODO – Yorum analizi (olursa iyi)
- [ ] Yalnızca kullanımına izin verilen yorumlar; olumlu/olumsuz öne çıkanların özeti — **yapılmadı:** izinli yorum kaynağı yok (Faz 8 raporu)
- [x] Yorum verisi yoksa "Bu ürün için yorum analizi mevcut değil" yazılır — ürün detayında "Yorum analizi" kartı

## Teslim çıktısı
- Favori → hedef fiyat → bildirim akışı ve tasarruf raporu çalışıyor — telefonda denendi (21 Aralık): favori, fiyat geçmişi kartı, asistanda "Mira Ultra yerine daha ucuz ne alabilirim?" → "Bunu seç" → Profil'de tasarruf tutarı ve rapor, Favoriler'de "Mira Ultra yerine seçtin". Push bildiriminin telefona gelmesi geliştirme derlemesinde denenecek

## 4 İlke Kontrolü
- [x] **Güvenlik:** Push token ve alarmlar kullanıcıya özel (RLS); bildirim izni kullanıcıdan isteniyor — sunucuya kullanıcı tablolarında okuma izni **verilmedi**; yalnızca 3 dar `security definer` fonksiyon (alarm sahiplen / geri al / geçersiz token sil), istemci rolleri çalıştıramaz. Favori fiyatlarını veritabanı yazar. Token biçim kontrolü; kayıtlarda token maskelenir; bildirim verisindeki ürün kimliği UUID değilse yok sayılır; hesap silinince cihazdaki önbellek de silinir
- [x] **Performans:** Fiyat kontrolü sunucuda toplu; uygulama pilini tüketmiyor — tek SQL sorgusu tüm alarmları kontrol eder, Expo'ya 100'erli gönderim; telefonda arka plan işi yok. Fiyat geçmişi 10 dk önbellekli, favoriler listesi sanallaştırılmış
- [x] **UX:** Tasarruf hesabının varsayımları açık; bildirim dili net — bildirim: "Mira Ultra 256 GB hedef fiyatının altına düştü: 18.500 TL (Örnek Mağaza). Hedefin: 20.000 TL." Demo fiyatta "Demo veri" eki. Her durumda (misafir, demo katalog, izin kapalı, Expo Go) ne olduğunu söyleyen mesaj
- [x] **Tasarım:** Grafik ve rozetler marka renkleriyle (tasarruf = yeşil) tutarlı — grafik ve tasarruf `saving`, artış `danger`, hedef çizgisi `accent`; ok + metin (yalnızca renk değil); tümü `theme.ts` belirteçleriyle. **Telefonda ekran görüntüsüyle kontrol edilmedi**

## Ölçümler ve notlar (gerçek değerler)
- **Test:** `api/` → `python -m pytest -q` → **260 test geçti** (236 eski + 14 `tests/test_alerts.py` + 10 `tests/test_categories.py`; Python 3.13). Mobil: `tsc --noEmit` ve `expo lint` hatasız; `expo export --platform android` paketi derleniyor.
- **Veritabanı:** `20261221100000_faz9_favoriler_alarmlar.sql` yerel PostgreSQL 16'da (pgvector'süz) iki kez üst üste uygulandı (tekrar çalıştırılabilir). `supabase/tests/faz9_testleri.sql` → **16/16 GEÇTİ** (istemci uydurma fiyat yazamaz, eklenme fiyatı değişmez, ürün kendinin alternatifi olamaz, geçmiş günlük en düşük, hatalı token reddi, kullanıcı bildirim işini çalıştıramaz, B A'nın alarmını görmez, yalnızca hedefin altındaki güncel fiyat bildirilir, 24 saat sınırı, geri alma, sunucu tabloyu doğrudan okuyamaz, geçersiz token temizliği).
- **Yeni kütüphaneler (kullanıcı onayıyla):** `expo-notifications` ~58.1.11, `@react-native-async-storage/async-storage` 2.2.0 (SDK 58 ile uyumlu sürümler).
- **Telefon denemesinde bulunup düzeltilenler (21 Aralık):**
  - Asistan "X yerine ne alabilirim?" cümlesinde yalnızca gerçek markaları (iPhone, Galaxy…) incelenen ürün sayıyordu; demo katalog markaları (Mira, Lima, Tuna, Bora, Sade, Ege, Vexa, Lumen, Kora, Nova, Orion, Vista) eklendi. "Oyun X", "Mini 32" gibi sıradan kelimeler bilerek eklenmedi.
  - Sunucunun Supabase'i bekleme süresi 1,5 sn idi; telefonun erişim noktasında `ReadTimeout` → incelenen ürün ve öneriler boş dönüyordu. 4 sn yapıldı, `.env`'de `CATALOG_TIMEOUT_SECONDS` ile ayarlanır.
  - Ders: bir faz dalını denemeden önce `git branch` ile doğru dalda olunduğu kontrol edilmeli (ilk deneme yanlışlıkla `main` üzerinde yapıldı).
- **Bilinen sınırlar:**
  - Android'de **Expo Go uzaktan bildirimi desteklemiyor** (SDK 53'ten beri). Uygulama Expo Go'da bildirim modülünü hiç yüklemez, alarm yine kaydedilir ve açıklama gösterilir. Gerçek bildirim için geliştirme derlemesi (`npx expo run:android` ya da EAS Build) + `EXPO_PUBLIC_EAS_PROJECT_ID` gerekir.
  - Expo "push receipt" (teslim makbuzu) kontrolü yok; yalnızca gönderim biletine bakılıyor (DeviceNotRegistered → token silinir).
  - Değişim oku son 24 saate değil, favoriye eklendiği ana göredir (bilerek: kullanıcı için daha anlamlı).
  - Misafirin cihazdaki favorileri, giriş yapınca hesaba taşınmaz (ayrı tutulur).

## Sonraki adım (isteğe bağlı) ve kurulum notları
1. Supabase → SQL Editor: `supabase/migrations/20261221100000_faz9_favoriler_alarmlar.sql` dosyasını yapıştırıp çalıştır (tekrar çalıştırılabilir).
2. `mobile/` içinde `npm install` (yeni iki kütüphane), sonra Expo Go'da: favori ekle/çıkar, uçak modunda favori ekle → internet gelince kaydediliyor mu, ürün detayında fiyat grafiği, asistanda "iPhone 15 yerine ne alabilirim?" → "Bunu seç" → Profil'de tasarruf.
3. Bildirimi denemek istersen: `npx eas init` → proje kimliğini `mobile/.env`'e `EXPO_PUBLIC_EAS_PROJECT_ID` olarak yaz → geliştirme derlemesi kur → alarm kur → `api/` içinde `python -m scripts.check_alerts`.
4. Zamanlama: `api/README.md` → "Fiyat alarmı bildirimleri" (Windows Görev Zamanlayıcı komutu).
