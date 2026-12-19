# Faz 8 – İzinli Canlı Ürün/Fiyat Veri Kaynaklarının Entegrasyonu

**Amaç:** Demo veriden, kullanım izni olan gerçek ve güncel ürün/fiyat verisine geçmek (öneri metni 8. bölüm).
**Süre:** 1.5 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `02-performans-hiz.mdc`

## Faz 7'den devralınan kararlar (19 Aralık 2026, kullanıcıyla konuşuldu)
- **Kategori genişletme bu fazla birlikte planlanır.** Kullanıcı uygulamanın yalnızca elektronik değil, **makyaj/kozmetik, kıyafet ve
  "her şey"** için çalışmasını istiyor. Karar: önce Faz 8 kaynak araştırması (hangi izinli kaynak hangi kategoride veri veriyor),
  sonra rapora bakıp başlangıç kategorileri birlikte seçilir, veri altyapısı baştan **çok kategorili** kurulur, en son seçilen
  kategoriler için puan kuralları ve asistanın anlayacağı kelimeler eklenir.
- Kategori fikirleri (karar verilmedi): makyaj/kozmetik (cilt tipi, ton, içerik — parfümsüz/vegan, ml/gram başına fiyat, "muadil"),
  kıyafet (beden, kumaş, kalıp, mevsim). Ayakkabı, ev, spor, kitap sonra.
- Şu anki kategoriler koda gömülü (`api/app/analyze/weights.py`, `rules.py`, `recommend/features.py`, mobil `mocks/products.ts`);
  yeni kategori eklemeyi kolaylaştırmak için veritabanından okunur hâle getirmek gündemde.
- Kaynak tablosuna her site için **kategori kapsamı** sütunu eklenir.

## TODO – Kaynak araştırması
- [ ] Trendyol, Hepsiburada, Amazon Türkiye, n11, MediaMarkt, Teknosa için tablo: resmî API / satış ortaklığı programı / ürün veri akışı var mı, şartlar, ücret, istek sınırı
- [ ] Kullanım şartlarını oku; **izin verilmeyen kazıma (scraping) yapılmaz**
- [ ] En az 1 izinli kaynak seç (ör. satış ortaklığı ürün akışı); yoksa durumu raporla ve demo veriyle devam et

## TODO – Veri toplayıcı (adapter) altyapısı
- [ ] `api/sources/` altında her kaynak için ayrı adaptör (ortak arayüz: `fetch_offers(product)`)
- [ ] Her kayıt: ürün/model, satıcı, fiyat, para birimi, ürün linki, `checked_at`, `source`
- [ ] Model eşleştirme: aynı ürün/model ve varyant (GTIN/EAN, model kodu); emin olunamazsa eşleştirme yapılmaz
- [ ] Zamanlanmış güncelleme (ör. 6 saatte bir); kaynak istek sınırlarına uy
- [ ] Hata olursa eski fiyat silinmez ama "güncel olmayabilir" olarak işaretlenir

## TODO – Demo/canlı ayrımı
- [ ] `is_demo` alanı tüm sorgularda taşınır; arayüzde "Demo veri" rozeti
- [ ] Demo veri hiçbir zaman güncel fiyat gibi sunulmaz
- [ ] Ayarlar ekranında veri kaynakları ve son güncelleme zamanı listesi

## Teslim çıktısı
- En az bir izinli kaynaktan gelen gerçek fiyatlar veya kaynak araştırma raporu + demo veriyle çalışan altyapı

## 4 İlke Kontrolü
- [ ] **Güvenlik / uyum:** Her kaynak için kullanım şartları kontrol edildi ve belgelendi; anahtarlar sunucuda
- [ ] **Performans:** Veri toplama arka planda; kullanıcı isteği beklemiyor
- [ ] **UX:** Fiyat kaynağı ve güncellik her fiyatta görünür
- [ ] **Tasarım:** Demo / güncel / eski fiyat durumları renk ve rozetle ayırt edilebilir
