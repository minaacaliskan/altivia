# Faz 10 – Test, Hata Düzeltme, Raporlama ve Sunum Hazırlığı

**Amaç:** Uygulamayı 4 ilkeye göre denetlemek, hataları düzeltmek, teknik raporu ve final sunumunu hazırlamak.
**Süre:** 1.5 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/` içindeki 4 ilke dosyası

## TODO – Test
- [ ] Mobil birim testleri (Jest + `jest-expo`): bileşenler, fiyat biçimlendirme, tasarruf hesabı
- [ ] Servis testleri (pytest): `/analyze` 30 cümle seti, `/recommend` senaryoları, LLM hata/yedek durumu
- [ ] RLS testleri: başka kullanıcının verisine erişim denemesi
- [ ] Gerçek cihaz testleri: 1 Android + 1 iOS (veya simülatör), küçük ve büyük ekran
- [ ] 5 kişilik kullanıcı testi: görevler (telefon bul, karşılaştır, alarm kur), süre ve takılma noktaları

## TODO – 4 ilke denetimi
- [ ] **Güvenlik:** repoda anahtar taraması (GitHub secret scanning), bağımlılık güvenlik uyarıları
- [ ] **Performans:** açılış süresi, arama ve öneri sürelerini ölç, tabloya yaz
- [ ] **UX:** kullanıcı testi bulgularını düzelt; ekran okuyucuyla temel akış
- [ ] **Tasarım:** tüm ekranların açık/koyu tema ekran görüntüleri; tutarsızlıkları düzelt

## TODO – Hata düzeltme ve yayın
- [ ] GitHub Issues'taki hataları önceliklendir ve kapat
- [ ] EAS Build ile Android APK üret (sunumda telefona kurulu)
- [ ] Sürüm etiketi: `v1.0.0`

## TODO – Raporlama ve sunum
- [ ] Teknik rapor: mimari, veri modeli, yapay zekâ akışı, puanlama formülü, veri kaynakları, sınırlılıklar
- [ ] Sunum (7–10 dk): problem → çözüm → canlı demo → yapay zekâ nasıl çalışıyor → sınırlılıklar → gelecek
- [ ] Canlı demo senaryoları: "20.000 TL altı üniversite telefonu", "iPhone 15 alternatifi", fiyat alarmı
- [ ] İnternet kesintisine karşı demo videosu (yedek)
- [ ] Olası sorular: "Fiyatlar gerçek mi?", "Yapay zekâ uydurursa?", "Hangi veri kaynakları?"

## Teslim çıktısı
- Test raporu, Android APK, teknik rapor, sunum dosyası, demo videosu, GitHub'da `v1.0.0`

## 4 İlke Kontrolü
- [ ] **Güvenlik:** Anahtar taraması temiz; RLS testleri geçti
- [ ] **Performans:** Hedef süreler (açılış < 2 sn, arama < 1 sn, öneri < 6 sn) ölçülerek sağlandı
- [ ] **UX:** Kullanıcı testindeki kritik sorunlar giderildi
- [ ] **Tasarım:** Sunum slaytları ALTIVIA marka kimliğiyle uyumlu
