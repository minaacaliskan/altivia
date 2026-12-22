# ALTIVIA – Teknik Rapor

**Proje:** Yapay Zekâ Destekli Akıllı Alışveriş ve Ürün Alternatifi Öneri Uygulaması
**Öğrenci:** Mina Çalışkan – 26019921010 · **Bölüm:** Bartın Üniversitesi, Yapay Zekâ Operatörlüğü
**Tarih:** 21 Aralık 2026 · **Repo:** https://github.com/minaacaliskan/altivia

## 1. Özet
ALTIVIA, kullanıcının günlük dille yazdığı alışveriş isteğini ("ders ve yazılım için 25.000 TL altı laptop") anlayan, bütçeye uyan ürünleri açıklanabilir bir fiyat/performans puanıyla sıralayan ve her önerinin nedenini gösteren bir mobil uygulamadır.

Uygulama uçtan uca çalışıyor: istek analizi, öneri, arama, karşılaştırma, favori, fiyat alarmı ve tasarruf raporu. Katalogda 10 telefon ve 3 laptop var; fiyatları 22 Aralık 2026'da mağaza sayfalarından **elle** kontrol edildi. İki önemli sınırı var: fiyatlar **otomatik güncellenmez**, çünkü kullanılabilir izinli bir canlı kaynak bulunamadı; yapay zekâ analizi (Google Gemini) gerçek anahtarla **yalnızca 4 cümleyle denendi**. Yapay zekâya ulaşılamazsa uygulama kurallı analizle çalışır.

## 2. Problem ve yaklaşım
Fiyat karşılaştırma siteleri "bu ürün en ucuz nerede?" sorusunu yanıtlar. ALTIVIA bir önceki soruyu hedefler: "Benim ihtiyacım için hangisi mantıklı?" Bunun için üç kural benimsendi:
1. Puanı yapay zekâ değil, yazılı bir formül verir.
2. Her öneri gerekçesini ve zayıf yönünü gösterir.
3. Bilinmeyen bilgi tahmin edilmez; "Bilgi yok" yazılır.

## 3. Mimari

| Parça | Teknoloji | Görevi |
|---|---|---|
| Mobil uygulama | Expo SDK 58, React Native 0.88, TypeScript 6.0 | Ekranlar, çevrimdışı önbellek |
| Analiz servisi | Python, FastAPI 0.168 | İstek analizi, puanlama, gerekçe |
| Veritabanı ve giriş | Supabase (PostgreSQL 17, pgvector) | Katalog, fiyatlar, kullanıcı verisi, RLS |
| Dil modeli (isteğe bağlı) | Google Gemini API (`gemini-3.5-flash-lite`, ücretsiz katman) ya da Claude API | İsteği yapılandırma, gerekçeyi cümleye çevirme |

Arama, ürün detayı ve favoriler telefondan doğrudan Supabase'e gider; ara sunucuya uğramadığı için hızlıdır. Yalnızca `/v1/analyze` ve `/v1/recommend` analiz servisini kullanır. Fiyat güncelleme ve alarm kontrolü, kullanıcıyı bekletmeyen ayrı işlerdir. Şema: `analiz/03-mimari.md`.

## 4. Veri modeli
Dokuz tablo vardır:
- **Katalog:** `categories`, `products`, `stores`, `offers`
- **Kullanıcı:** `profiles`, `favorites`, `price_alerts`, `searches`
- **İşletim:** `source_runs` (fiyat güncelleme turlarının kaydı)

Önemli kararlar:
- Bir ürün satırı bir varyanttır; fiyatlar aynı model ve varyant üzerinden karşılaştırılır.
- `offers` tablosuna yalnızca ekleme yapılır. Eski fiyat silinmez, böylece fiyat geçmişi oluşur; güncel fiyat `current_offers` görünümünden okunur.
- Demo kayıtlar `is_demo` ile işaretlidir ve ekranda "Demo veri" rozetiyle görünür.
- Profilde ad tutulmaz. Hesap silinince kullanıcının bütün kayıtları silinir (KVKK).

## 5. Yapay zekâ akışı
1. **Anlama:** Metinden kategori, bütçe, amaçlar, istenmeyenler ve varsa incelenen ürün çıkarılır. API anahtarı varsa dil modeli (Gemini ya da Claude), yoksa ya da cevap geçersizse kurallı çözümleyici çalışır.
2. **Gösterme:** Sonuç "Şunu anladım" kartında gösterilir; kullanıcı düzeltebilir.
3. **Aday bulma:** Kategori ve bütçeye uyan ürünler veritabanından gelir, zorunlu özellikler süzülür.
4. **Puanlama:** Formülle sıralanır (§6).
5. **Gerekçe:** Bütçeden kalan, öne çıkan iki özellik, zayıf yön ve tasarruf veriden kurulur. Dil modeli yalnızca bunu cümleye çevirir.

**Uydurmaya karşı önlem:** Modelin cümlesi şemaya uymalı, içindeki her sayı o ürünün verisinde geçmeli ve başka ürün adı içermemelidir. Uymayan cümle atılır, yerine şablon cümle gelir. Kullanıcı metni sistem talimatından ayrı gönderilir; modelin veritabanına erişimi ve aracı yoktur. Bu kontroller sahte model cevaplarıyla test edildi.

## 6. Puanlama formülü
```
Uygunluk (U)          = Σ (ağırlık × özellik puanı) / Σ ağırlık
Fiyat verimliliği (E) = 100 × (U / fiyat) / listedeki en yüksek (U / fiyat)
F/P                   = 0,75 × U + 0,25 × E
```
- Özellikler 0–100 ölçeğine çevrilir. Ağırlıklar amaca göre değişir: "yazılım" işlemci ve RAM'i iki kat önemser, "oyun oynamıyorum" ekran kartını hesaptan çıkarır.
- Bilgisi olmayan özellik 50 (nötr) sayılır ve puan "kısmi" işaretlenir.
- İncelenen bir ürün varsa yalnızca ondan ucuz, aynı kategorideki ürünler aday olur; sıralama `0,6 × benzerlik + 0,4 × F/P` ile yapılır.
- %75 / %25 oranı denemeyle seçildi: %70'te "kamera önemli" diyen kullanıcıya zayıf kameralı ucuz telefon birinci çıkıyordu.

**Örnek** ("30.000 TL altı telefon, kamera benim için önemli, oyun oynamıyorum", 22 Aralık 2026 fiyatları):

| Sıra | Ürün | Fiyat | F/P (10 üzerinden) |
|---|---|---|---|
| 1 | REDMI Note 15 Pro 5G | 25.696 TL | 8,5 |
| 2 | REDMI Note 15 Pro | 25.999 TL | 8,2 |
| 3 | REDMI Note 15 | 23.299 TL | 7,0 |

Kamera istendiği için en ucuz telefonlar değil, 200 MP kameralı modeller öne çıkar. Ayrıntı: `analiz/07-oneri-puani.md`.

## 7. Veri kaynakları
Amazon Türkiye, Trendyol, Hepsiburada, n11, MediaMarkt ve Teknosa incelendi (19 Aralık 2026). Mağaza API'leri satıcıların kendi ürünleri içindir; ortaklık programları çoğunlukla bağlantı verir, veri vermez. En yakın aday Amazon Creators API'dir, ancak satış yapmış ve kabul edilmiş ortaklık hesabı ister.

İzinsiz veri toplama (kazıma) yapılmadı. Bunun yerine kaynak bağlanınca kullanılacak altyapı kuruldu: ortak adaptör arayüzü, GTIN / model koduyla eşleştirme ve kaynağa göre "eski fiyat" işareti. Ayrıntı: `analiz/08-veri-kaynaklari.md`.

## 8. Güvenlik
- Gizli anahtarlar yalnızca sunucudadır; geçmiş taramasında sızan anahtar bulunmadı.
- Bütün tablolarda RLS açıktır; 30 SQL testi başka kullanıcının verisine erişimi ve bütünlük kurallarını dener.
- Metin en fazla 500 karakterdir; dakikada 10 istek sınırı vardır.
- Satıcı bağlantısı yalnızca `https` ise ve mağazanın kayıtlı alan adındaysa kabul edilir.

## 9. Test ve performans
55 mobil, 290 servis ve 46 veritabanı testi geçti. Test aşamasında 11 hata bulunup düzeltildi; en önemlisi, karşılaştırma tablosunda "TL" yerine sütun numarası yazılmasıydı.

Kurallı öneri yerelde ortanca 3,4 ms, 10.054 ürünlük arama sorgusu 86–108 ms sürdü. Bunlara internet gecikmesi dâhil değildir. Açılış süresi ölçülmedi, yapay zekâlı yolun süresi rapora kaydedilmedi. Ayrıntı: `test/test-raporu.md`.

## 10. Sınırlılıklar
1. **Fiyatlar otomatik güncellenmez.** 13 gerçek ürünün fiyatı elle yazıldı ve 3 gün sonra "Eski fiyat" görünür. Ürün sayısı azdır, laptop yalnızca 3 tanedir. Demo ürünler gizlendi.
2. **Yapay zekâ az örnekle denendi.** Gemini, 22 Aralık 2026'da gerçek anahtarla 4 cümlede 4 doğru sonuç verdi; bu sayı genel başarıyı göstermeye yetmez. Claude seçeneği gerçek anahtarla denenmedi. Kurallı analiz 30 cümlelik sette 30/30 doğru, ama set küçük ve geliştirme sırasında yazıldı; gerçek kullanıcılarda oran düşebilir.
3. **Vektör benzerliği kullanılmıyor.** Altyapı hazır, embedding'ler üretilemedi (`onnxruntime`, Python 3.14'ü desteklemiyordu). Benzerlik özellik ve fiyattan hesaplanıyor.
4. **Push bildirimi telefonda denenmedi.** Android'de Expo Go desteklemediği için geliştirme derlemesi gerekir.
5. **Yorum analizi yok.** İzinli yorum kaynağı bulunamadı; ekranda "mevcut değil" yazar.
6. **Hız sınırı ve önbellek tek sunucu içindir.** Birden çok sunucuda ortak depo gerekir.
7. **Android APK üretilmedi.** Android cihaz olmadığı için uygulama Expo Go ile gösteriliyor.
8. **Kullanıcı testi sınırlı.** Prototip 3 kişiyle denendi ve bulunan sorunlar düzeltildi. Son sürümle planlanan 5 kişilik test, yeterli katılımcı bulunamadığı için yapılmadı.

## 11. Gelecek çalışmalar
Öncelik izinli bir ürün akışı bağlamaktır; kod hazır olduğu için bu, yapılandırma ve GTIN'li ürün eklemeyle başlar. Ardından yapay zekâ ile daha geniş doğruluk ve süre ölçümü, embedding üretimi ve daha geniş kullanıcı testi gelir.
