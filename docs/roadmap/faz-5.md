# Faz 5 – Ürün Arama, Listeleme ve Karşılaştırma

**Amaç:** Kullanıcının ürün arayıp listeleyebilmesi, bir ürünün satıcı fiyatlarını görmesi ve ürünleri karşılaştırabilmesi.
**Süre:** 1 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/02-performans-hiz.mdc` + `03-kullanici-deneyimi.mdc`

## TODO – Arama ve listeleme
- [ ] Metin araması (ürün adı, marka) – PostgreSQL tam metin araması
- [ ] Filtreler: kategori, fiyat aralığı, marka; sıralama: fiyat, F/P
- [ ] Yazarken arama (300 ms debounce), sonsuz kaydırma (20'şer)
- [ ] Sonuç kartı: görsel, ad, en düşük fiyat, satıcı, son kontrol zamanı, demo rozeti

## TODO – Ürün detayı ve fiyat karşılaştırma (Özellik 5.3)
- [ ] Teknik özellikler tablosu (eksik özellik "Bilgi yok" olarak gösterilir)
- [ ] **Satıcı fiyat listesi:** satıcı, fiyat, para birimi, "X saat önce kontrol edildi", ürün sayfasına git
- [ ] Sadece aynı model ve mümkünse aynı varyant (renk/hafıza) karşılaştırılır
- [ ] 7 günden eski fiyatlar "güncel olmayabilir" uyarısıyla gri gösterilir
- [ ] Ürün sayfası bağlantısı uygulama içi tarayıcıda açılır

## TODO – Ürün karşılaştırma (Özellik 5.5)
- [ ] 2–3 ürün seçme, alt çubukta seçim özeti
- [ ] Yan yana tablo: fiyat, teknik özellikler, puanlar; her satırda en iyi değer vurgulu
- [ ] Farklı kategorileri karşılaştırmayı engelle + açıklama
- [ ] Artılar / eksiler özeti

## Teslim çıktısı
- Arama → detay → satıcı fiyatları → karşılaştırma akışı çalışıyor

## 4 İlke Kontrolü
- [ ] **Güvenlik:** Arama girdisi parametreli sorguyla (SQL enjeksiyonu yok); dış bağlantılar doğrulanmış alan adlarına gidiyor
- [ ] **Performans:** Arama < 1 sn; 1000 ürünlük listede kaydırma akıcı
- [ ] **UX:** Fiyatın kaynağı ve zamanı her yerde görünür; sonuç yoksa öneri sunuluyor
- [ ] **Tasarım:** Karşılaştırma tablosu küçük ekranda yatay kaydırılabilir ve okunaklı
