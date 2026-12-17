# Faz 5 – Ürün Arama, Listeleme ve Karşılaştırma

**Amaç:** Kullanıcının ürün arayıp listeleyebilmesi, bir ürünün satıcı fiyatlarını görmesi ve ürünleri karşılaştırabilmesi.
**Süre:** 1 hafta · **Durum:** 🟨 Telefonda doğrulandı; uygulama içi tarayıcı (onay bekliyor) ve F/P sıralaması (Faz 7) açık
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/02-performans-hiz.mdc` + `03-kullanici-deneyimi.mdc`

## TODO – Arama ve listeleme
- [x] Metin araması (ürün adı, marka) – PostgreSQL tam metin araması (ön ek eşleşmeli; `20261217100000_faz5_arama.sql`)
- [x] Filtreler: kategori, fiyat aralığı, marka; sıralama: fiyat, ad
  - [ ] F/P sıralaması: puan veritabanında Faz 7'de oluşacak; o zaman `search_products`'a eklenecek
- [x] Yazarken arama (300 ms debounce), sonsuz kaydırma (20'şer)
- [x] Sonuç kartı: görsel, ad, en düşük fiyat, satıcı, son kontrol zamanı, demo rozeti

## TODO – Ürün detayı ve fiyat karşılaştırma (Özellik 5.3)
- [x] Teknik özellikler tablosu (eksik özellik "Bilgi yok" olarak gösterilir)
- [x] **Satıcı fiyat listesi:** satıcı, fiyat, para birimi, "X saat önce kontrol edildi", ürün sayfasına git
- [x] Sadece aynı model ve mümkünse aynı varyant (renk/hafıza) karşılaştırılır (her varyant ayrı ürün satırı; detayda varyant notu)
- [x] 7 günden eski fiyatlar "güncel olmayabilir" uyarısıyla gri gösterilir
- [ ] Ürün sayfası bağlantısı uygulama içi tarayıcıda açılır — şimdilik https doğrulamalı olarak telefonun tarayıcısında açılıyor; uygulama içi için `expo-web-browser` (yeni kütüphane) onayı bekleniyor

## TODO – Ürün karşılaştırma (Özellik 5.5)
- [x] 2–3 ürün seçme, alt çubukta seçim özeti
- [x] Yan yana tablo: fiyat, teknik özellikler, puanlar; her satırda en iyi değer vurgulu (✓ + renk; yalnızca sayısal ve kıyaslanabilir satırlar)
- [x] Farklı kategorileri karşılaştırmayı engelle + açıklama
- [x] Artılar / eksiler özeti

## Teslim çıktısı
- Arama → detay → satıcı fiyatları → karşılaştırma akışı çalışıyor

## Doğrulama notları
- `tsc --noEmit` ve `expo lint` hatasız; SQL, geçici PostgreSQL 16'da denendi (ön ek arama, sıralama, sayfalama, marka listesi).
- 17.12.2026: migration Supabase SQL Editor'da uygulandı ("Success"); `search_products('a')` ürün döndürdü.
- 17.12.2026 Expo Go'da denendi: ön ek arama ("lum" → Lumen Air 14), kategori + fiyat filtresi, sonuç yok ekranı, satıcı listesi + "Ürüne git", 2 ürün karşılaştırma, farklı kategori engeli, açık/koyu tema — hepsi beklendiği gibi.
- Ölçüm: "kora" araması yazmayı bırakınca < 1 sn'de geldi; mevcut demo katalogda hızlı kaydırmada takılma yok.
- Açık: 1000 ürünlük listede kaydırma, katalog büyüyünce (Faz 8) tekrar ölçülecek. Büyük sistem yazı boyutu denenmedi.

## 4 İlke Kontrolü
- [x] **Güvenlik:** Arama girdisi parametreli sorguyla (SQL enjeksiyonu yok; geçici PostgreSQL'de `'; drop table …` denendi, tablo sağlam); dış bağlantılar yalnızca https ve veritabanı tetikleyicisiyle mağaza alan adına bağlı
- [x] **Performans:** Arama < 1 sn (cihazda ölçüldü); kaydırma mevcut katalogda akıcı — 1000 ürünlük test Faz 8'e
- [x] **UX:** Fiyatın kaynağı ve zamanı her yerde görünür; sonuç yoksa öneri sunuluyor
- [x] **Tasarım:** Karşılaştırma tablosu küçük ekranda yatay kaydırılabilir ve okunaklı (açık/koyu temada kontrol edildi)
