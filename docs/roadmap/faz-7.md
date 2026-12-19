# Faz 7 – Alternatif Ürün ve Fiyat/Performans Önerileri

**Amaç:** İhtiyaca uygun ürünleri ve daha uygun fiyatlı alternatifleri açıklanabilir bir puanla bulup gerekçeleriyle sunmak
(Özellikler 5.2, 5.4; öneri metni 7. bölüm adım 3–5).
**Süre:** 1.5 hafta · **Durum:** ✅ Tamam (19 Aralık 2026) · tek açık iş: embedding'leri üretmek (Python 3.14 uyumu bekleniyor, notlara bak)
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/01-guvenlik.mdc` + `03-kullanici-deneyimi.mdc`

## TODO – Ürün eşleştirme (adım 3)
- [x] Faz 6 ölçütlerine göre filtre: kategori + bütçe + zorunlu özellikler
- [ ] Ürün metinlerinden embedding üret (`multilingual-e5-small`, 384 boyut) → `products.embedding` — betik hazır (`api/scripts/embed_products.py`, fastembed), **çalıştırılamadı:** `onnxruntime` henüz Python 3.14 için yok
- [x] pgvector HNSW indeksi; "iPhone 15'e benzer" gibi isteklerde vektör benzerliğiyle aday bul (RPC hazır; embedding yokken özellik + fiyat benzerliği kullanılır)
- [x] Ad benzerliği tek başına yeterli sayılmaz: kategori + özellik + fiyat birlikte değerlendirilir

## TODO – Açıklanabilir fiyat/performans puanı (adım 4)
- [x] Her özellik için 0–100 normalize puan (işlemci, RAM, depolama, ekran, pil, kamera…)
- [x] Kullanıcı amacına göre ağırlıklar (Faz 6 eşlemesi) → **uygunluk puanı**
- [x] **F/P puanı** = uygunluk ve fiyat verimliliğinin ağırlıklı toplamı (formül `docs/analiz/07-oneri-puani.md`'de yazılı)
- [x] Puanlama tamamen formülle; LLM puan **üretmez**
- [x] Eksik özellik varsa puan "kısmi veri" olarak işaretlenir

## TODO – Öneri ve açıklama (adım 5)
- [x] `POST /recommend`: en uygun 3–5 ürün + referans ürüne göre daha ucuz alternatifler
- [x] Her öneri için yapılandırılmış gerekçe: bütçeye kalan, öne çıkan 2 özellik, benzerlik %, tasarruf
- [x] LLM yalnızca bu yapılandırılmış gerekçeyi Türkçe, kısa bir açıklamaya çevirir; açıklamadaki her sayı veriden gelir
- [x] "En mantıklı seçim" vurgusu + varsa önemli bir dezavantaj
- [x] Konsept prototipteki benzerlik/F/P mantığını Python'a taşı ve aynı test cümleleriyle karşılaştır

## TODO – Mobil
- [x] Öneri kartları: "Neden bu ürün?" açılır bölümü, tasarruf rozeti, F/P rozeti
- [x] "Daha ucuz olsun", "Kamera önemli" gibi takip butonları (bağlam hatırlanır)

## Teslim çıktısı
- "iPhone 15 alternatifi" ve "25.000 TL ders laptopu" senaryolarında gerekçeli, doğru öneriler

## 4 İlke Kontrolü
- [x] **Güvenlik:** Açıklamadaki ürün/fiyat bilgileri veritabanıyla eşleşiyor (uydurma kontrolü testi) — sahte LLM ile test edildi; **gerçek Claude ile denenmedi**
- [ ] **Performans:** Öneri < 6 sn; vektör araması indeksli — kurallı yol ≈ 2–5 ms ✓, RPC HNSW'li ✓; **LLM'li yol ve gerçek Supabase üzerinden süre ölçülmedi**
- [x] **UX:** Her öneri gerekçeli; puanın nasıl hesaplandığı "?" ile açıklanıyor (telefonda denendi ✓)
- [x] **Tasarım:** Öneri kartları ve rozetler tutarlı; en iyi seçim görsel olarak belirgin — ortak `Badge`/`theme.ts`; telefonda koyu temada denendi (açık tema ayrıca bakılmadı)

## Ölçümler ve notlar (gerçek değerler)
- **Test:** `api/` içinde `python -m pytest -q` → 140 test geçti (102 eski + 38 yeni; Python 3.13 ile koşuldu). Mobil: `tsc --noEmit` ve `expo lint` hatasız.
- **Senaryo "25.000 TL ders laptopu"** ("Öğrenciyim, ders ve yazılım için 25.000 TL'ye kadar laptop, oyun oynamıyorum"):
  Lumen Air 14 (F/P 6,5, kısmi) · Vexa Pro 15 (6,4) · Kora Slim 15 (6,1) · Nova Book 13 (5,8) · Zefir Öğrenci 14 (5,6).
  Hepsi bütçe içinde, oyun yok → ekran kartı hesaba girmiyor. Prototiple ilk 3 aynı, 2. ve 3. yer farklı (gerekçe `07-oneri-puani.md` §6).
- **Senaryo "iPhone 15 alternatifi":** demo katalogda iPhone yok (seed uydurma markalarla). Bu yüzden senaryo, testte eklenen
  bir referans ürünle (iPhone 15, 52.999 TL örnek fiyat) denendi: Mira Ultra, Tuna Pro 12, Bora Max, Lima X5, Lima X5 Lite;
  hepsi telefon, hepsi referanstan ucuz, tasarruf = referans − fiyat. Gerçek uygulamada iPhone katalogda yoksa referans `null` olur,
  tasarruf gösterilmez ve öneri kategoriye göre yapılır (uydurma yok).
- **Hız:** kurallı yol (LLM'siz) yerelde 2–5 ms. Sunucu bütçesi: analiz LLM'i ≤ 8 sn ise gerekçe LLM'ine kalan süre verilir
  (en çok 4 sn, toplam 9,5 sn). Yani metinle gelen istekte iki LLM çağrısı da yavaşsa < 6 sn hedefi aşılabilir; ölçüm anahtarla yapılmalı.
  Düzeltilmiş ölçütle (`parsed`) gelen istekte analiz LLM'i hiç çağrılmaz.
- **Veritabanı:** `20261218100100_faz7_oneri_adaylari.sql` (RPC) ve `20261218100000_faz7_demo_ozellikler.sql` (demo laptoplara
  ekran kartı, demo telefonlara kamera) yerel PostgreSQL 16 + pgvector 0.6 ile denendi; RPC'nin döndürdüğü satırlar puanlamaya
  verilip aynı sıralama alındı. **Supabase'e henüz uygulanmadı:** `supabase db push` (ya da SQL Editor'de iki dosya sırayla).
- **Embedding:** kullanıcı onayıyla `fastembed==0.10.0` eklendi (yalnızca `requirements-jobs.txt`; API sunucusu kullanmaz).
  Model fastembed listesinde hazır olmadığı için Hugging Face'teki resmî ONNX dosyasıyla tanıtılıyor. Betik sahte model ve sahte
  veritabanıyla test edildi (4 test → toplam 140); vektör metin biçimi yerel pgvector'de doğrulandı (384 boyut). **Gerçek model burada
  indirilemedi** (huggingface.co bu ortamdan erişilemiyor) → ilk gerçek çalıştırma kullanıcının bilgisayarında. Embedding yokken
  benzerlik = özellik + fiyat; vektör gelince RPC otomatik kullanır.
- **Mobil:** asistan artık tek istekle `/v1/recommend` çağırıyor (analiz + öneri; hız sınırını iki katı harcamasın diye).
  Ölçüt düzeltilince öneriler `parsed` ile yenilenir. "Kamerası iyi olsun" düğmesi "Kamera önemli 📸" oldu. `EXPO_PUBLIC_API_URL`
  boşsa eski demo çözümleyici çalışır ve öneri kartı çıkmaz. **Telefonda henüz denenmedi.**
- **Bilinen sınırlar:** zorunlu özellik süzgeci yalnızca tanıdığı ifadelerde çalışır (kablosuz, bluetooth, gürültü engelleme, 5G, OLED,
  AMOLED, 4K, SSD); tanımadığı istekte ürün elenmez. Kulaklık ve TV'de katalogda az özellik olduğu için puanlar çoğunlukla "kısmi".
  Demo satıcı bağlantıları gerçek olmadığı için kartta "satıcıya git" düğmesi yok; "Ürünü incele" yalnızca ürün uygulamada varsa çıkar.
- **19 Aralık – Supabase'te bulunan sorun:** sunucu anahtarı (service_role) katalog görünümünü okuyamıyordu
  (`permission denied for view current_offers`). `20261219100000_servis_rolu_izinleri.sql` yalnızca katalog tablolarına okuma ve
  `products.embedding` sütununa yazma izni verir; kullanıcı tablolarına izin vermez. Yerel PostgreSQL'de hata önce tekrar üretildi,
  sonra izinle düzeldiği doğrulandı.
- **19 Aralık – telefonda deneme (iPhone, Expo Go, gerçek Supabase):** ders laptopu senaryosunda öneri kartları ve "En mantıklı seçim" geldi;
  "?" açıklaması, "Neden bu ürün?", "Kamera önemli 📸" ve "Daha ucuz olsun" düğmeleri kullanıcı tarafından denendi ve çalıştı.
  Yol boyunca bulunan ve düzeltilen hatalar: virgülsüz cümlede olumsuzluğun tüm amaçlara yayılması, yeni `sb_secret` anahtarlarının
  Bearer olarak gönderilmesi, service_role okuma izni eksikliği. Migration'lar SQL Editor'den elle uygulandı (`create or replace` ile
  tekrar çalıştırılabilir).
- **Embedding açık iş:** `fastembed`'in bağımlılığı `onnxruntime` Python 3.14 için paket yayımlamamış (kullanıcının bilgisayarında
  `pip install` başarısız oldu). Seçenekler: onnxruntime 3.14 desteği çıkınca aynı komutu çalıştırmak ya da yalnızca bu iş için ayrı bir
  Python 3.13 ortamı kurmak. O zamana kadar benzerlik özellik + fiyattan hesaplanır; uygulama etkilenmez.
- **Güvenlik notu:** kurulum sırasında bir Supabase secret key ekran görüntüsünde göründü; anahtar Supabase'te silinip yenisi oluşturuldu.
- **19 Aralık – kapanış işleri:** Faz 5'ten devredilen F/P sıralaması yapıldı. Mobil uygulama artık prototipteki elle yazılmış
  puanları değil, formülle hesaplanan genel F/P puanını gösteriyor (katalog, ürün detayı, karşılaştırma, sonuçlar, arama sıralaması).
  Puan `api/scripts/score_products.py` ile sunucuda hesaplanıp `products.fp_score`'a yazılır (migration `20261219100100_fp_puani.sql`
  demo değerleri içerir). Küçük ev aletlerinde puan yok ("Puan yok" yazar); kulaklıkta "kısmi". Sayılar prototipten düşük çıkar
  (ör. Lumen Air 14: 8,7 → 5,9) çünkü ölçek mutlak. Telefonda denendi ✓ (F/P sıralaması, ürün puanı, "Puan yok").
- **19 Aralık – mobil uygulama Supabase'e bağlandı:** `mobile/.env`'de Supabase adresi ve publishable anahtar yoktu; uygulama arama ve
  katalogda telefondaki demo veriyle çalışıyordu. Artık gerçek veritabanından okuyor (yalnızca publishable anahtar; gizli anahtar mobile
  girmez). Görülen küçük hata: aramada "Lima Lima X5" (marka iki kez) → düzeltildi.
