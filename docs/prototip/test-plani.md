# ALTIVIA Prototip Test Planı (3 kişi)

**Amaç:** Kod yazmadan önce akışın anlaşılır olup olmadığını görmek.
**Süre:** Kişi başı 10–15 dakika · **Kişi sayısı:** 3 (en az 1'i telefon kullanan, teknik olmayan biri)
**Prototip:** `docs/prototip/index.html` (tarayıcıda aç) ya da yayınlanan sayfa linki. Link özeldir; kişilere vermeden önce sayfanın **Paylaş** menüsünden izin ver.

## Hazırlık
- Prototipi telefonda aç (ya da bilgisayarda dar pencerede). Soldaki ekran listesine dokunmalarını söyleme, sadece telefonun içini kullansınlar.
- Ekran kaydı ya da not defteri hazır olsun. Yönlendirme yapma, "Neden böyle yaptın?" diye sorma, sadece izle.
- Kişiye söyle: "Seni değil uygulamayı test ediyoruz. Yanlış cevap yok. Düşündüklerini yüksek sesle söyle. Fiyatlar uydurma."

## Görevler
Her görevden önce başlangıç ekranını belirt. Kişi görevi bitirince ya da 2 dakikada takılırsa dur.

| # | Görev (kişiye böyle oku) | Başlangıç | Başarı ölçütü |
|---|---|---|---|
| 1 | "Uygulamayı açıp hesap oluşturmak istiyorsun." | Açılış | Kayıt sekmesini bulur, şifre kurallarını görür |
| 2 | "Ders için 25.000 TL altı bir laptop önerisi almak istiyorsun." | Ana sayfa | Asistana ulaşır, örnek cümle ya da kendi cümlesiyle öneri alır (≤ 2 adım) |
| 3 | "Asistanın seni nasıl anladığını söyle." | Asistan, öneri sonrası | "Anladığım" özetini fark eder |
| 4 | "İlk önerinin neden seçildiğini ve fiyatın ne zaman kontrol edildiğini bul." | Asistan | "Neden bu ürün?" ve "3 saat önce" bilgisini bulur |
| 5 | "Bu ürünü favorilerine ekle ve fiyat 22.000 TL altına inince haber verilsin." | Ürün detayı | Kalbe dokunur, alarm kurar, geri bildirimi görür |
| 6 | "Üç laptop'u yan yana karşılaştır, hangisi sana uygun söyle." | Sonuçlar | Karşılaştırma ekranına gider, bir karar verir |
| 7 | "Ne kadar tasarruf ettiğini bul." | Ana sayfa | Rapor sekmesini bulur |
| 8 | "Hesabını silmek istiyorsun." | Ana sayfa | Profil → Hesabı sil yolunu bulur, onay penceresini okur |

## Gözlem formu (her kişi için kopyala)
**Kişi:** ______ · **Yaş aralığı:** ______ · **Telefon kullanımı:** az / orta / çok · **Tarih:** ______

| Görev | Tamamladı mı? (E / Y / Yardımla) | Süre | Takıldığı yer / söylediği söz |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |

**Bitiş soruları**
1. Uygulama sence ne işe yarıyor? (kendi cümlesiyle)
2. Önerilen ürüne güvendin mi? Neden / neden değil?
3. "Demo veri" ve "F/P" ne demek anladın mı?
4. Karışık ya da gereksiz bulduğun bir ekran var mı?
5. 1–5 arası: kullanımı ne kadar kolaydı?

## Sonuçları değerlendirme
- **Sorun sayısı:** 3 kişiden **2'si aynı yerde takıldıysa** o ekran düzeltilir (Faz 3'e geçmeden).
- **Önem:** görevi tamamlayamadı = yüksek · yardım gerekti = orta · yavaşladı = düşük.
- Hedefler: görev 2 ve 5'te üç kişinin de yardımsız tamamlaması; "Neden bu ürün?" bilgisini en az 2 kişinin kendi başına bulması.
- Bulguları `docs/prototip/test-sonuclari.md` dosyasına yaz (sorun, kaç kişi, önerilen düzeltme). Düzeltmeleri prototipe uygula, sonra `docs/roadmap/faz-2.md` içindeki test maddesini `[x]` yap ve `docs/YOL_HARITASI.md` tablosunda Faz 2'yi ✅ yap.
