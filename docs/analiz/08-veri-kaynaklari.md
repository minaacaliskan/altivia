# 08 – İzinli Veri Kaynakları Araştırması (Faz 8)

**Tarih:** 19 Aralık 2026 · **Hazırlayan:** Faz 8 çalışması
**Soru:** ALTIVIA, Türkiye'deki büyük mağazaların ürün ve fiyat verisini **izinli** bir yoldan (resmî API, satış ortaklığı
ürün akışı, izinli veri akışı) alabilir mi?

> Kural (`.cursor/rules/01-guvenlik.mdc`): kullanım şartlarını ihlal eden kazıma (scraping) yapılmaz.
> Bir kaynağın izin verdiği belgelenmeden o kaynaktan veri çekilmez.

## 1. Özet tablo

| Mağaza | Resmî API | Satış ortaklığı (affiliate) | Ürün/fiyat veri akışı | ALTIVIA için durum |
|---|---|---|---|---|
| **Amazon Türkiye** | PA-API 5 kapatıldı (istek → 403). Yerine **Creators API**; Türkiye (amazon.com.tr) destekleniyor | Amazon Associates (Satış Ortaklığı) | Creators API ürün + fiyat verir | ⏳ **En uygun aday, ama şu an erişim yok.** Yalnızca nitelikli satış yapmış ve kabul edilmiş ortaklar kaydolabilir. Başlangıç sınırı 1 istek/sn, günde 8.640 istek; 30 gün satış yoksa erişim kapanır. |
| **Trendyol** | Var, ama **satıcılar için** (kendi mağazasının ürün/stok/fiyat/sipariş yönetimi) | TrendFam influencer programı (≥ 10 bin Instagram takipçisi) | Yok; program yalnızca kişisel link verir | ❌ Üçüncü taraf için ürün/fiyat verisi yok |
| **Hepsiburada** | Var, ama **satıcılar için** (pazaryeri entegrasyonu) | "Link Gelir" (uygulama içinden ürün linki paylaşma) | Bulunamadı; programda geliştirici API'si veya akış anlatılmıyor | ❌ Üçüncü taraf için veri yok |
| **n11** | Var, ama **satıcılar için** (mağaza API anahtarı) | Bir ağda (Cuelinks) tıklama başı kampanya listeleniyor, **duraklatılmış** | Bulunamadı | ❌ Şu an kullanılabilir değil |
| **MediaMarkt Türkiye** | Kamuya açık API bulunamadı (pazaryeri satıcı paneli var) | Türkiye için program bulunamadı | Bulunamadı | ❌ |
| **Teknosa** | Kamuya açık API yok (pazaryeri satıcı paneli var) | "Paylaş Kazan / Bi'Link": ürün başına kişisel link, komisyon %0,5–4 | Yok; yalnızca tek tek link | ❌ Veri yok |

**Sonuç:** 19 Aralık 2026 itibarıyla, bir öğrenci projesinin **hemen** kullanabileceği izinli bir ürün/fiyat akışı **yok**.
Satış ortaklığı programları (Trendyol, Hepsiburada, Teknosa) yalnızca *link* verir, *veri* vermez. Mağaza API'leri
satıcının kendi ürünlerini yönetmesi içindir; başka mağazaların fiyatını okumaya izin vermez.

Bu yüzden faz dosyasındaki yedek yol uygulanır: **durum raporlanır, demo veriyle devam edilir** ve canlı kaynak geldiğinde
kod değişmeden takılabilecek altyapı hazırlanır (`api/sources/`).

## 2. Kaynak kaynak ayrıntı

### Amazon Türkiye – Creators API (en güçlü aday)
- PA-API 5 artık kullanımdan kaldırıldı; çağrılar 403 `AccessDeniedException` döndürüyor. Yerine REST tabanlı Creators API geldi.
- Creators API'nin yerel ayar listesinde Türkiye / amazon.com.tr var.
- **Şart:** nitelikli satış yönlendirmiş ve kabul edilmiş Associates hesabı. Sayı resmî sayfada yazmıyor.
- **Sınır:** ilk 30 gün 1 TPS ve günde 8.640 istek; sonra son 30 günün satışına göre artar (en çok 10 TPS).
  Sınır aşılırsa 429. 30 gün art arda satış yoksa erişim kapanır, satış gelince geri açılır.
- **Ücret:** yok (gelir komisyon modeliyle).
- **ALTIVIA için:** Associates hesabı açılıp satış yapılırsa bir `amazon` adaptörü yazılabilir. 6 saatte bir ~100 ürün
  günde ~400 istek eder; ilk sınırın çok altında. Kimlik bilgileri yalnızca `api/.env`'de durur.
- Fiyat gösterme kuralları (zaman damgası, önbellek süresi vb.) Associates sözleşmesinden erişim alındığında ayrıca okunmalı;
  ALTIVIA zaten her fiyatta son kontrol zamanını ve "satıcıda değişmiş olabilir" uyarısını gösteriyor.

### Trendyol
- Geliştirici belgeleri, API'lerin pazaryeri ortakları (satıcılar) ve Trendyol Yemek için olduğunu, ürün aktarma, stok/fiyat
  güncelleme ve sipariş işleri için kullanıldığını söylüyor. Başka satıcıların fiyatını okumak için genel bir API yok.
- TrendFam: en az 10 bin Instagram takipçisi, kişisel link, komisyon. Veri akışı yok.

### Hepsiburada
- Pazaryeri entegrasyonu satıcılar için. "Link Gelir" programı müşterilerin tek tıkla ürün paylaşıp komisyon kazanmasını
  sağlıyor (elektronikte ortalama %2). Programda API veya ürün akışından söz edilmiyor.

### n11
- Mağaza API anahtarı satıcının kendi mağazası içindir. Bir satış ortaklığı ağında n11 kampanyası listelenmiş ama duraklatılmış.

### MediaMarkt Türkiye, Teknosa
- İkisinde de kamuya açık ürün/fiyat API'si bulunamadı. Teknosa "Paylaş Kazan": tek tek ürün linki, kazanç üst sınırı 10.000 TL.

### Bilinçli olarak kullanılmayanlar
- **Fiyat karşılaştırma siteleri (Akakçe, Cimri vb.) ve "scraper API" servisleri:** veriyi mağazalardan izinsiz toplayan
  üçüncü taraflardan almak da izinsiz kazıma sayılır → kullanılmaz.
- **Mağaza sitelerini doğrudan okumak:** kullanım şartları kontrol edilmeden ve izin alınmadan yapılmaz.

## 3. Önerilen yol

1. **Şimdi:** demo veriyle devam. Demo veri her yerde "Demo veri" rozetiyle, güncel fiyat gibi değil gösterilir.
2. **Altyapı hazır (Faz 8):** `api/sources/` adaptörleri + `python -m scripts.update_prices`. İki adaptör:
   - `demo`: demo mağazaların fiyatlarını uydurma ama tutarlı biçimde yeniler (yalnızca altyapıyı uçtan uca denemek için,
     her kayıt `is_demo = true`).
   - `feed`: bir satış ortaklığı ağının ya da mağazanın **yazılı izinle** verdiği CSV/JSON ürün akışını okur. Kullanım şartlarının
     linki ve kontrol tarihi yapılandırmada yazılı değilse **çalışmaz**.
3. **Sonra:** Amazon Associates hesabı açılıp Creators API erişimi alınırsa `amazon` adaptörü (aynı arayüz).
   Ya da bir mağaza/ağ ürün akışı verirse yalnızca `api/sources.json`'a bir kayıt eklemek yeter.

## 4. Kaynaklar
- [Amazon Creators API – PA-API 5 kaldırma duyurusu](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/paapiv5-deprecation)
- [Amazon Creators API – yerel ayarlar (Türkiye)](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/locale-reference)
- [Amazon Creators API – kayıt şartları](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/onboarding/register-for-creators-api)
- [Amazon Creators API – istek sınırları](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/concepts/api-rates)
- [Trendyol geliştirici belgeleri – genel bakış](https://developers.trendyol.com/en/docs/overview)
- [Trendyol TrendFam influencer programı](https://www.trendyol.com/en/s/trendyol-influencer-program)
- [Hepsiburada Link Gelir haberi (Medyascope, Nisan 2024)](https://medyascope.tv/2024/04/18/hepsiburada-tavsiye-ekonomisini-buyutuyor-tavsiyenin-lideri-link-gelir-ile-hanelere-1-milyar-tl-kazandiracak/)
- [n11 satış ortaklığı kampanyası (Cuelinks)](https://www.cuelinks.com/campaigns/n11-affiliate-program)
- [Teknosa Paylaş Kazan](https://www.teknosa.com/paylas-kazan)
- [MediaMarkt Türkiye site özeti (llms.txt)](https://mediamarkt.com.tr/llms.txt)

## 5. Ek: Hangi kaynak hangi kategoride veri veriyor? (çok kategorili karar için)

Karar: ALTIVIA yalnızca elektronik için değil; kozmetik/makyaj, giyim ve diğer kategoriler için de çalışacak.
Bu yüzden her kaynağın **hangi kategorilerde** veri verdiğine ayrıca bakıldı (19 Aralık 2026).

| Kaynak | Veri veriyor mu? | Kapsadığı kategoriler | Not |
|---|---|---|---|
| **Amazon TR – Creators API** | ⏳ Erişim şartlı (bkz. §2) | 13 arama kategorisi: Tüm Kategoriler, Bebek, Kitaplar, Bilgisayarlar, Elektronik, Diğer Her Şey, **Moda**, Ev ve Mutfak, Ofis Ürünleri, Spor, Yapı Market, Oyuncaklar ve Oyunlar, PC ve Video Oyunları | Türkiye listesinde ayrı bir **"Güzellik/Kozmetik" kategorisi yok**; kozmetik ürünleri ancak "Tüm Kategoriler" ya da "Diğer Her Şey" araması ile gelir. Yanıtta fiyat (`offersV2`) ve küresel ürün kimlikleri (`externalIds`, barkod için) var. |
| **Satış ortaklığı ağları (ör. Admitad)** | ✅ Ağ ve mağaza kabul ederse | Ağdaki **mağazanın** sattığı her şey (moda, kozmetik, elektronik…) | Mağaza ürün akışı yüklediyse yayıncı (ALTIVIA) indirebilir: YML/XML, Google Merchant veya CSV; fiyat, link, kategori zorunlu, barkod isteğe bağlı; ağda 6 saatte bir güncellenir. Hangi Türk mağazalarının akış verdiği ancak ağa üye olunca görülür. **En gerçekçi çok kategorili yol bu.** |
| **Boyner** | ❓ | Moda | Bir ağda Türkiye için tıklama başı kampanya listelenmiş; ürün akışından söz edilmiyor, durumu belirsiz. |
| **Watsons, Gratis (kozmetik)** | ❌ Bulunamadı | Kozmetik | Bulunan Watsons programları Malezya/Endonezya/Hong Kong için; Türkiye programı ve ürün akışı bulunamadı. |
| Trendyol, Hepsiburada, n11, Teknosa | ❌ (bkz. §1) | Her kategori satıyorlar | Ama üçüncü tarafa veri vermiyorlar; programlar yalnızca link. |
| MediaMarkt | ❌ | Elektronik | — |

**Çıkan sonuç:**
1. Kategori seçimi bir kaynağa bağlı kalmamalı: veri altyapısı baştan **çok kategorili** kurulur (kategori + kategoriye özel özellik şeması).
2. Canlı veri gelirse en olası yollar: (a) bir satış ortaklığı ağındaki mağazaların ürün akışı — kategori mağazaya bağlı; (b) Amazon TR — moda ve elektronik iyi, kozmetik zayıf.
3. Kozmetik ve giyimde **barkod** önemli: giyimde aynı modelin her beden/renk varyantının ayrı barkodu olur; eşleştirme bu yüzden varyant (beden, renk, hacim/ml) düzeyinde yapılmalı.

Ek kaynaklar:
- [Amazon Creators API – Türkiye yerel ayarı (kategori listesi)](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/locale-reference/turkey)
- [Amazon Creators API – SearchItems](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/api-reference/operations/search-items)
- [Admitad – ürün akışı nedir, nasıl yüklenir](https://support.mitgo.com/hc/en-us/articles/4405920538897)
- [Boyner satış ortaklığı kampanyası (Cuelinks)](https://www.cuelinks.com/campaigns/boyner-affiliate-program)
- [Watsons satış ortaklığı programları (Cuelinks)](https://www.cuelinks.com/campaigns/watsons-affiliate-program)

> Not: şartlar değişebilir. Bir kaynağı açmadan önce o günkü kullanım şartlarını tekrar oku ve tarihini `api/sources.json`'a yaz.

## 6. Ek (22 Aralık 2026): elle kontrol edilen gerçek fiyatlar
Otomatik ve izinli kaynak bulunamadığı için 10 telefon ve 10 laptopun fiyatı mağaza sayfalarından **bir kişi tarafından** bakılıp yazılır.
Program sayfayı okumaz. Her fiyatta mağaza, link ve kontrol tarihi zorunludur; 3 günden eski fiyat "Eski fiyat" görünür.
- Ürünler ve özellik kaynakları: `api/data/gercek_urunler.json` (bulunamayan özellik yazılmadı)
- Fiyatlar: `api/data/gercek_fiyatlar.csv` → `python -m scripts.manual_prices` → SQL
- Yeni işlemcilerin (Exynos, Helio G100/G200, Ryzen AI, Core 5) puan kademeleri `features.py` içinde; bunlar geliştiricinin yaklaşık sıralamasıdır.
