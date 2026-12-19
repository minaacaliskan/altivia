# Faz 8 – İzinli Canlı Ürün/Fiyat Veri Kaynaklarının Entegrasyonu

**Amaç:** Demo veriden, kullanım izni olan gerçek ve güncel ürün/fiyat verisine geçmek (öneri metni 8. bölüm).
**Süre:** 1.5 hafta · **Durum:** ✅ Tamam (19 Aralık 2026) · izinli canlı kaynak **yok** → faz dosyasındaki yedek yol: rapor + demo veriyle çalışan altyapı (telefonda denendi).
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `02-performans-hiz.mdc`

## TODO – Kaynak araştırması
- [x] Trendyol, Hepsiburada, Amazon Türkiye, n11, MediaMarkt, Teknosa için tablo: resmî API / satış ortaklığı programı / ürün veri akışı var mı, şartlar, ücret, istek sınırı → `docs/analiz/08-veri-kaynaklari.md`
- [x] Kullanım şartlarını oku; **izin verilmeyen kazıma (scraping) yapılmaz** — kazıma kodu yok; akış adaptörü şartların linki ve kontrol tarihi yazılmadan çalışmaz
- [x] En az 1 izinli kaynak seç (ör. satış ortaklığı ürün akışı); yoksa durumu raporla ve demo veriyle devam et — **kullanılabilir izinli kaynak yok** (rapor §1). En yakın aday Amazon Creators API (Türkiye destekli, ama nitelikli satış yapmış ve kabul edilmiş ortak şartı var)

## TODO – Veri toplayıcı (adapter) altyapısı
- [x] `api/sources/` altında her kaynak için ayrı adaptör (ortak arayüz: `fetch_offers(product)`) — `base.py` (arayüz), `feed.py` (izinli CSV/JSON akışı), `demo.py`
- [x] Her kayıt: ürün/model, satıcı, fiyat, para birimi, ürün linki, `checked_at`, `source` — ayrıca yazmadan önce kontrol: fiyat > 0, ISO para birimi, link https ve mağazanın kendi alan adında, zaman gelecekte değil
- [x] Model eşleştirme: aynı ürün/model ve varyant (GTIN/EAN, model kodu); emin olunamazsa eşleştirme yapılmaz — `sources/matching.py`: önce GTIN (kontrol hanesi doğrulanır), yoksa model kodu + marka + varyant; ad benzerliği tek başına asla; birden çok ürüne uyan kayıt yazılmaz
- [x] Zamanlanmış güncelleme (ör. 6 saatte bir); kaynak istek sınırlarına uy — `python -m scripts.update_prices`; kaynak başına en kısa aralık (varsayılan 6 sa, en az 1 sa), istekler arası bekleme, 429'da tur durur. Zamanlama: Windows Görev Zamanlayıcı / cron komutu `api/README.md`'de (**kullanıcının bilgisayarında kurulmadı**)
- [x] Hata olursa eski fiyat silinmez ama "güncel olmayabilir" olarak işaretlenir — `offers` ekleme-yalnızca; tur hata verirse `stores.last_status = 'error'` ve `current_offers.is_stale` o turdan eski fiyatları işaretler (yerel PostgreSQL'de denendi)

## TODO – Demo/canlı ayrımı
- [x] `is_demo` alanı tüm sorgularda taşınır; arayüzde "Demo veri" rozeti — `current_offers.is_demo` / `best_is_demo` artık mobilde okunuyor; ürün kartı ve favorilerdeki koşulsuz demo rozeti, verideki duruma bağlandı
- [x] Demo veri hiçbir zaman güncel fiyat gibi sunulmaz — `priceStatus()`: demo ya da bilinmiyorsa "Demo veri", asla "Güncel"; demo kaynak canlı mağazaya yazamaz (iş bunu reddeder)
- [x] Ayarlar ekranında veri kaynakları ve son güncelleme zamanı listesi — Profil → **Veri kaynakları** (`app/kaynaklar.tsx`, `data_sources` görünümü)

## TODO – Çok kategorili genişleme (kullanıcı kararı, 19 Aralık 2026)
Karar: uygulama yalnızca elektronik değil; makyaj/kozmetik, giyim ve diğer kategoriler için de çalışacak.
- [x] Kaynak araştırmasına "hangi kategoride veri veriyor" eklendi → `docs/analiz/08-veri-kaynaklari.md` §5 (Amazon TR'de ayrı kozmetik kategorisi yok; en gerçekçi yol satış ortaklığı ağlarının mağaza ürün akışları)
- [x] Başlangıç kategorileri birlikte seçildi: elektroniğin 5 kategorisi kalıyor + **Makyaj, Cilt bakımı, Giyim, Ayakkabı**
- [x] Altyapı çok kategorili: tek kategori listesi `api/app/categories.py` (şema, LLM talimatı, netleştirme soruları buradan); tutarlılık testi `tests/test_categories.py`
- [x] Puan kuralları: 4 kategori için özellik → 0–100 kuralları ve kategoriye özel amaç çarpanları → `docs/analiz/07-oneri-puani.md` §8
- [x] Asistanın anlayacağı kelimeler: ürün türleri (ruj, fondöten, nemlendirici, tişört, mont, bot…), amaçlar (özel gün, kış, yaz, yürüyüş), cilt tipi, SPF, vegan, parfümsüz, mat, kalıcı, kumaş (pamuk/keten/yün), hakiki deri, beden ("M beden", "38 beden") ve numara ("42 numara")
- [x] Demo ürünler: 23 ürün, 48 demo fiyat (`20261220100100_faz8_yeni_kategoriler.sql`, tekrar çalıştırılabilir); mobil çevrimdışı demo katalog aynı ürünlerle
- [x] Mobil: kategori adları/simgeleri (💄 🧴 👕 👟), hızlı cevap düğmeleri, ana sayfada iki yeni örnek istek

## Teslim çıktısı
- En az bir izinli kaynaktan gelen gerçek fiyatlar veya kaynak araştırma raporu + demo veriyle çalışan altyapı → **rapor + altyapı** ✓

## 4 İlke Kontrolü
- [x] **Güvenlik / uyum:** Her kaynak için kullanım şartları kontrol edildi ve belgelendi; anahtarlar sunucuda — rapor + `terms_url`/`terms_checked_on` zorunlu; akış adresi/token `.env`'de, `sources.json` repoya girmez; hata kayıtlarında adreslerin yol/sorgu kısmı (token) silinir; service_role yalnızca `offers`'a ekleyebilir (güncelleyemez/silemez), `stores`'ta yalnızca durum sütunlarını yazabilir; `source_runs` istemcilere kapalı
- [x] **Performans:** Veri toplama arka planda; kullanıcı isteği beklemiyor — iş ayrı süreç; mobil kaynak listesini tek sorguyla, gereken sütunlarla alıyor
- [x] **UX:** Fiyat kaynağı ve güncellik her fiyatta görünür — rozet + "x saat önce kontrol edildi" + ürün detayında kaynak adı; Veri kaynakları ekranı (telefonda denendi ✓)
- [x] **Tasarım:** Demo / güncel / eski fiyat durumları renk ve rozetle ayırt edilebilir — turkuaz / yeşil / amber + metin; kontrast hesaplandı; açık ve koyu temada telefonda denendi ✓

## Ölçümler ve notlar (gerçek değerler)
- **Test:** `api/` içinde `python -m pytest -q` → **184 test geçti** (151 eski + 33 yeni `tests/test_sources.py`; Python 3.13 ile). Mobil: `tsc --noEmit` ve `expo lint` hatasız.
- **Veritabanı:** `20261220100000_faz8_veri_kaynaklari.sql` yerel PostgreSQL 16'da (pgvector'süz, yalnızca katalog tabloları + seed) iki kez üst üste çalıştırıldı (tekrar çalıştırılabilir). Denenenler:
  hata sonrası canlı mağazanın 2 saatlik fiyatı `is_stale = true` oldu; service_role mağaza adını değiştiremedi ve `offers`'tan silemedi;
  anon `source_runs`'u okuyamadı, `data_sources`'u okudu. 19 Aralık'ta Supabase SQL Editor'den uygulandı ✓.
- **Uçtan uca demo turu (yerel):** demo adaptörü 3 demo mağazada 68 fiyat üretti, service_role olarak eklendi (URL tetikleyicisi geçti). Önceden 9 günlük
  "eski" olan 4 fiyat taze oldu; `data_sources` 3 mağazayı `ok` gösterdi. 19 Aralık'ta gerçek Supabase üzerinden de çalıştırıldı (kullanıcının bilgisayarı): demo fiyatlar yazıldı, ardından 31 ürünün F/P puanı otomatik yeniden hesaplandı ✓.
- **Hız:** 10.000 satırlık akış + 500 ürün → tur 1,4 sn (sahte veritabanı, ağ hariç). Eşleştirme her kayıt için tüm ürünleri tarıyor; katalog büyürse dizinlenmeli.
- **Kaynağa göre "eski fiyat":** canlı mağazalarda 24 saat (6 saatlik 4 tur kaçarsa), demo mağazalarda eskisi gibi 7 gün (`stores.stale_after`).
  Mobil artık 7 gün kuralını değil veritabanının `is_stale` işaretini kullanıyor (cihazdaki demo katalogda 7 gün kuralı yedek).
- **Rozet renkleri:** Demo rozeti `warning`'den `accent`'e taşındı (önceden demo ile eski fiyat aynı renkti). Açık temada rozet zemini %10'a indirildi:
  küçük yazı beyaz kartta turkuaz 4,67:1, yeşil 4,78:1 (önce 4,29 ve 4,35 → AA altındaydı). `docs/marka-rehberi.md` güncellendi.
- **Bilinen sınırlar:** demo ürünlerinde GTIN/model kodu yok, yani gerçek bir akış gelse bile bu ürünlerle **eşleşmez** (bilerek). Gerçek kaynak gelince ürünler
  GTIN'leriyle kataloğa eklenmeli. Akıştaki ürün linki mağazanın kendi alan adında olmalı (veritabanı kuralı); satış ortaklığı yönlendirme linkleri bu yüzden
  doğrudan yazılamaz, gerekirse ayrı bir alan tasarlanmalı. Amazon adaptörü yazılmadı (erişim yok, denenemezdi).
- **19 Aralık – telefonda deneme (Expo Go, gerçek Supabase):** Profil → Veri kaynakları, ürün detayındaki fiyat rozetleri, açık ve koyu tema kullanıcı tarafından denendi, sorun yok.
- **Not (kullanıcı ortamı):** bilgisayarda iki kopya var; asıl proje `Documents\altivia\altivia` (`.venv` ve `.env` orada). Dıştaki `Documents\altivia` eski bir kopya.
- **19 Aralık – çok kategorili genişleme:** `pytest` → **236 test** (52 yeni `tests/test_categories.py`); `tsc` ve `expo lint` hatasız.
  Senaryolar (demo katalog): "yağlı cildim için 600 TL SPF 50 güneş kremi" → Güneşli SPF 50 Krem; "hassas cildim, parfümsüz nemlendirici" → Kadife Bariyer
  Krem var, parfümlü tonik yok; "42 numara koşu ayakkabısı 3500 TL altı" → Hızlı Koşu R1 ve Esinti ilk iki, klasik deri ayakkabı yok; "su geçirmez bot kış için"
  → yalnızca su geçirmez iki ayakkabı. Migration yerel PostgreSQL 16'da iki kez çalıştırıldı (fiyatlar çoğalmadı). Aynı gün Supabase SQL Editor'den uygulandı ✓ ve telefonda (Expo Go, gerçek Supabase) yeni kategoriler ve örnek istekler kullanıcı tarafından denendi ✓.
