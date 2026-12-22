# Faz 10 – Test, Hata Düzeltme, Raporlama ve Sunum Hazırlığı

**Amaç:** Uygulamayı 4 ilkeye göre denetlemek, hataları düzeltmek, teknik raporu ve final sunumunu hazırlamak.
**Süre:** 1.5 hafta · **Durum:** ✅ Tamamlandı (21 Aralık 2026) · APK ve 5 kişilik kullanıcı testi yapılmadı (nedenleri aşağıda) · yedek video ve `v1.0.0` etiketi sunum provasından sonra
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/` içindeki 4 ilke dosyası

## TODO – Test
- [x] Mobil birim testleri (Jest + `jest-expo`): bileşenler, fiyat biçimlendirme, tasarruf hesabı — 51 test, `cd mobile && npm test`
- [x] Servis testleri (pytest): `/analyze` 30 cümle seti, `/recommend` senaryoları, LLM hata/yedek durumu — 260 test geçti
- [x] RLS testleri: başka kullanıcının verisine erişim denemesi — 5 yeni deneme eklendi, 30/30 (yerel PostgreSQL 16)
- [ ] Gerçek cihaz testleri: 1 Android + 1 iOS (veya simülatör), küçük ve büyük ekran
- [ ] 5 kişilik kullanıcı testi: görevler (telefon bul, karşılaştır, alarm kur), süre ve takılma noktaları — **yapılmadı:** yeterli katılımcı bulunamadı; prototip 3 kişiyle denenmişti. Form hazır: `docs/test/kullanici-testi.md`

## TODO – 4 ilke denetimi
- [x] **Güvenlik:** repoda anahtar taraması, bağımlılık güvenlik uyarıları — anahtar yok; npm'de Expo'dan gelen 3 orta düzey uyarı (GitHub'da secret scanning ve Dependabot'un açık olduğunu ayrıca kontrol et)
- [ ] **Performans:** açılış süresi, arama ve öneri sürelerini ölç, tabloya yaz — sunucu ve sorgu ölçüldü; telefondaki süreler bekliyor (`docs/test/test-raporu.md` §5)
- [ ] **UX:** kullanıcı testi bulgularını düzelt; ekran okuyucuyla temel akış
- [x] **Tasarım:** ekranların açık/koyu tema ekran görüntüleri; tutarsızlıkları düzelt — 10 ekran, web derlemesinden (`docs/test/ekranlar/`)

## TODO – Hata düzeltme ve yayın
- [ ] GitHub Issues'taki hataları önceliklendir ve kapat
- [ ] EAS Build ile Android APK üret (sunumda telefona kurulu) — **yapılmadı:** Android cihaz yok; sunumda Expo Go kullanılacak
- [ ] Sürüm etiketi: `v1.0.0`

## TODO – Raporlama ve sunum
- [x] Teknik rapor (`docs/teknik-rapor.md`): mimari, veri modeli, yapay zekâ akışı, puanlama formülü, veri kaynakları, sınırlılıklar
- [x] Sunum (7–10 dk; 10 slayt, konuşma notlu): problem → çözüm → canlı demo → yapay zekâ nasıl çalışıyor → sınırlılıklar → gelecek
- [x] Canlı demo senaryoları: "20.000 TL altı üniversite telefonu", "Mira Ultra yerine daha ucuz ne alabilirim?", fiyat alarmı — `docs/sunum/demo-ve-sorular.md` (iPhone 15 demo katalogda olmadığı için değişti)
- [ ] İnternet kesintisine karşı demo videosu (yedek)
- [x] Olası sorular: "Fiyatlar gerçek mi?", "Yapay zekâ uydurursa?", "Hangi veri kaynakları?"

## Teslim çıktısı
- Test raporu, Android APK, teknik rapor, sunum dosyası, demo videosu, GitHub'da `v1.0.0`

## 4 İlke Kontrolü
- [x] **Güvenlik:** Anahtar taraması temiz; RLS testleri geçti
- [ ] **Performans:** Hedef süreler (açılış < 2 sn, arama < 1 sn, öneri < 6 sn) ölçülerek sağlandı
- [ ] **UX:** Kullanıcı testindeki kritik sorunlar giderildi
- [x] **Tasarım:** Sunum slaytları ALTIVIA marka kimliğiyle uyumlu

## Notlar
- **Bulunan ve düzeltilen 8 hata:** `docs/test/test-raporu.md` §3.
- **Yeni kütüphaneler (yalnızca geliştirme, uygulama paketine girmez):** `jest` 30.5.2, `jest-expo` 58.0.17, `@react-native/jest-preset` 0.88.2,
  `react-test-renderer` 19.3.0 ve tip paketleri. İlk ikisi planda vardı; diğerleri bileşen testlerinin çalışması için gerekli.
- **21 Aralık – telefonda deneme (Expo Go):** asistan önerisi, ana sayfa ile rapordaki tasarrufun aynı olması, karşılaştırmada "TL" ve koyu temada "Hesabımı sil" yazısı kullanıcı tarafından denendi, dördü de doğru.
- **22 Aralık – yapay zekâ:** ücretsiz seçenek olarak Google Gemini eklendi (`api/app/llm_client.py`). Gerçek anahtarla `check_llm` 4/4 doğru.
- **22 Aralık – yapay zekâ etiketi:** "Yapay zekâ ile anlaşıldı" rozeti yalnızca cevabı dil modeli verdiyse görünür. Çalışan sunucuda `/v1/analyze` cevabı `source: llm` olarak doğrulandı.
- **22 Aralık – gerçek fiyatlar:** 10 telefon ve 3 laptopun fiyatı mağaza sayfalarından elle yazıldı (`api/data/gercek_fiyatlar.csv`), demo ürünler gizlendi. Yenilemek için: CSV'yi güncelle → `python -m scripts.manual_prices` → SQL'i çalıştır → `python -m scripts.score_products`.
- **22 Aralık – telefonda deneme:** gerçek fiyatlar ve Gemini ile iki demo cümlesi telefonda (Expo Go) denendi, beklenen ürünler çıktı.
