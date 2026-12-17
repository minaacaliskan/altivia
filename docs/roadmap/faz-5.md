# Faz 5 – Ürün Arama, Listeleme ve Karşılaştırma

**Amaç:** Kullanıcının ürün arayıp listeleyebilmesi, bir ürünün satıcı fiyatlarını görmesi ve ürünleri karşılaştırabilmesi.
**Süre:** 1 hafta · **Durum:** 🟨 Kod hazır; Supabase'e migration uygulanacak, telefonda doğrulanacak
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
- Yapılacak: migration'ı Supabase'e uygula (SQL Editor ya da `supabase db push`), uygulamayı Expo Go'da dene.
- Süre ölçümü (arama < 1 sn, 1000 ürünlük liste) cihazda ölçülünce aşağıya yazılacak; tahminle işaretlenmedi.

## 4 İlke Kontrolü
- [x] **Güvenlik:** Arama girdisi parametreli sorguyla (SQL enjeksiyonu yok; geçici PostgreSQL'de `'; drop table …` denendi, tablo sağlam); dış bağlantılar yalnızca https ve veritabanı tetikleyicisiyle mağaza alan adına bağlı
- [ ] **Performans:** Arama < 1 sn; 1000 ürünlük listede kaydırma akıcı
- [x] **UX:** Fiyatın kaynağı ve zamanı her yerde görünür; sonuç yoksa öneri sunuluyor
- [ ] **Tasarım:** Karşılaştırma tablosu küçük ekranda yatay kaydırılabilir ve okunaklı
