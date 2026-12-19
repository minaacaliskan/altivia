# ALTIVIA – Öneri ve F/P Puanı (Faz 7)

**Kod:** `api/app/recommend/` · **Testler:** `api/tests/test_recommend.py` · **Uç nokta:** `POST /v1/recommend`

Bu belge, öneri listesinin nasıl kurulduğunu ve puanların nasıl hesaplandığını anlatır.
Puanların hepsi **formülle** hesaplanır; yapay zekâ (LLM) puan üretmez, yalnızca hazır gerekçeyi cümleye çevirir.

## 1. Akış

1. **Ölçütler:** Kullanıcının cümlesi Faz 6 analiziyle çözülür (kategori, bütçe, amaçlar, istemedikleri, referans ürün).
   Kullanıcı ölçütleri düzelttiyse (`parsed`), bu adım atlanır.
2. **Adaylar:** Veritabanından tek sorguyla gelir (`recommend_candidates`): aynı kategori + bütçe aralığı,
   her ürünün en düşük güncel fiyatı ve (varsa) referans ürüne vektör benzerliği.
3. **Süzgeç:** Zorunlu özellikler (ör. "kablosuz", "gürültü engelleme"); referans varsa ondan ucuz olanlar.
4. **Puan → sıralama → gerekçe** (aşağıda).

## 2. Özellik puanları (0–100)

Katalogdaki metin ("16 GB", "Ryzen 7", "1,3 kg") aynı ölçeğe çevrilir (`features.py`):

| Özellik | Kural (özet) |
|---|---|
| İşlemci | Kademe tablosu (ör. Intel N100 = 20, Core i5 = 60, Ryzen 7 = 80, Snapdragon 8 Gen 3 = 95) |
| RAM, depolama | Logaritmik ölçek: 8→16 GB farkı, 16→32 GB farkıyla aynı değerde |
| Pil | Laptop 4–14 saat · telefon 3000–6000 mAh · kulaklık 4–40 saat (doğrusal) |
| Ağırlık | 1,0 kg = 100, 2,6 kg = 0 (hafif = iyi) |
| Ekran | Telefon: LCD 40, AMOLED 75, LTPO 90 · laptop: 55 + OLED 30 + 120 Hz üstü 15 |
| Kamera | MP (logaritmik) + OIS 15 + ikinci arka kamera 10 |
| Ekran kartı | Dahili 20, RTX 4050 65, RTX 4060 75 … |
| TV | Ekran boyutu (32–75"), panel (LED 50, QLED 75, OLED 95; HD −25), yenileme hızı |

Okunamayan ya da katalogda olmayan özellik **tahmin edilmez** (`None`).
Küçük ev aletlerinde türler (süpürge, blender…) karşılaştırılamadığı için özellik puanı yoktur.

## 3. Uygunluk, fiyat verimliliği ve F/P

```
Uygunluk (U)          = Σ (ağırlık × özellik puanı) / Σ ağırlık
Fiyat verimliliği (E) = 100 × (U / fiyat) / listedeki en yüksek (U / fiyat)
F/P                   = 0,75 × U + 0,25 × E        (0–100; uygulamada 10 üzerinden gösterilir)
```

- **Ağırlıklar** kullanıcının amacından gelir (Faz 6, `weights.py`): "yazılım" → işlemci ve RAM ×2; "oyun yok" → ekran kartı 0.
  Ağırlığı 0 olan özellik ne puanı ne de dezavantaj listesini etkiler.
- **Eksik bilgi:** Ağırlığı olan bir özelliğin bilgisi yoksa o özellik **50 (nötr)** sayılır ve puan **"kısmi veri"** olarak işaretlenir;
  eksik özellikler kartta "Bilgi yok" satırında yazılır. Neden: 0 saymak ürünü haksız cezalandırır, hiç saymamak ise
  "bilgisi az olan ürün daha iyi görünür" hatasına yol açar.
- **Neden %75 uygunluk?** İlke "sadece daha ucuzunu değil, daha mantıklısını bul". %70'te, "kamera önemli" diyen
  kullanıcıya kamerası belirgin biçimde zayıf ama ucuz telefon birinci çıkıyordu; %75'te kamerası iyi olan öne geçti.
- Özellik puanı hiç yoksa (ör. ev aleti) F/P yalnızca fiyattan gelir: `100 × en düşük fiyat / fiyat` ve her zaman "kısmi veri".

## 4. Referans ürüne benzerlik ("iPhone 15'e benzer")

```
Benzerlik = 0,8 × özellik yakınlığı + 0,2 × fiyat yakınlığı          (0–1)
          (vektör benzerliği varsa: 0,5 × vektör + 0,5 × yukarıdaki)
özellik yakınlığı = 1 − ortalama |puan_ref − puan_aday| / 100   (iki üründe de bilgisi olan özellikler)
fiyat yakınlığı   = 1 − |fiyat_ref − fiyat_aday| / fiyat_ref
```

- Yalnızca **aynı kategori** ve **referanstan ucuz** ürünler aday olur; ad benzerliği tek başına yetmez.
- Benzerliği 0,45'in altındaki ürün "alternatif" sayılmaz.
- Sıralama: `0,6 × benzerlik × 100 + 0,4 × F/P` (referans yoksa yalnızca F/P; eşitlikte ucuz olan önde).
- Vektör (embedding) sütunu `products.embedding` + HNSW indeksi hazır; embedding'ler üretilene kadar benzerlik yalnızca
  özellik + fiyattan hesaplanır.

## 5. Gerekçe ve uydurma kontrolü

Her öneri için önce **yapılandırılmış gerekçe** kurulur: bütçeden kalan, öne çıkan 2 özellik (değeri katalogdaki metinle aynı),
benzerlik %, tasarruf (referans fiyatı − ürün fiyatı) ve en önemli tek dezavantaj (amaç için önemli ama zayıf özellik;
yoksa 7 günden eski fiyat uyarısı). 1. sıradaki ürün "En mantıklı seçim" olarak işaretlenir.

LLM açıksa bu veri kısa bir Türkçe cümleye çevrilir. Cümle **gösterilmeden önce** kontrol edilir:

- JSON şemasına uymalı, en fazla 220 karakter,
- içindeki **her sayı** o ürünün verisinde geçmeli (fiyat, bütçe farkı, tasarruf, %, puan, özellik değerleri),
- başka bir ürünün adını içermemeli.

Kurala uymayan cümle atılır, yerine veriden şablonla kurulan cümle gelir (`fallback_used: true`, mobilde "Hızlı sonuç gösteriliyor").
Şablon cümlelerin de aynı kontrolden geçtiği testle doğrulanır.

## 6. Konsept prototiple karşılaştırma

Prototipte (`docs/prototip/index.html`) "25.000 TL ders laptopu" için elle yazılmış puanlar vardı:
Lumen Air 14 (8,7) > Kora Slim 15 (8,2) > Vexa Pro 15 (7,9). Python formülüyle aynı cümle:

| Sıra | Ürün | Fiyat | F/P (10 üzerinden) |
|---|---|---|---|
| 1 | Lumen Air 14 | 22.900 TL | 6,5 (kısmi: pil bilgisi yok) |
| 2 | Vexa Pro 15 | 24.750 TL | 6,4 |
| 3 | Kora Slim 15 | 21.999 TL | 6,1 |
| 4 | Nova Book 13 | 15.999 TL | 5,8 |
| 5 | Zefir Öğrenci 14 | 11.499 TL | 5,6 (kısmi) |

İlk 3 ürün ve 1. sıra aynı; 2. ve 3. yer değişti. Neden: "yazılım" amacı işlemciye ×2 ağırlık veriyor ve Vexa'nın
Ryzen 7 işlemcisi ile 1 TB depolaması, Kora'nın 2.751 TL daha düşük fiyatından daha ağır basıyor. Prototip puanları formülsüzdü;
bu fark bilerek bırakıldı. Puanların genel olarak daha düşük olmasının nedeni ölçeğin mutlak olması (100 = en üst seviye donanım).

## 7. Genel (katalog) F/P puanı

Asistan dışındaki ekranlar (katalog, arama, ürün detayı, karşılaştırma) kullanıcının amacını bilmez. Orada gösterilen
puan, aynı formülün **eşit ağırlıklı** hâlidir (`scoring.catalog_scores`):

- Ağırlıklar: kategorinin katalogda ölçülebilen tüm özellikleri eşit. Fiyat verimliliği aynı kategorideki ürünlerle kıyaslanır.
- 0–10 ölçeğinde, tek ondalık (`products.fp_score`). Sunucuda `api/scripts/score_products.py` hesaplar; fiyatlar değişince yeniden çalışır.
- **Özellik puanı hiç yoksa puan verilmez** (ör. küçük ev aletleri): süpürge ile kahve makinesini yalnızca fiyatla kıyaslamak yanıltır.
- Kategorinin özelliklerinin yarısından azı ölçülebiliyorsa puan **"kısmi"** sayılır (ör. kulaklık: yalnızca pil ve gürültü engelleme).
- Asistandaki öneri puanı bundan farklı olabilir: orada ağırlıklar senin amacına göre değişir ("yazılım" → işlemci ×2).

## 8. Güzellik ve moda kategorileri (Faz 8)

Aynı formül (U, E, F/P) yeni kategorilerde de kullanılır; değişen yalnızca özellik listesi ve özellik → puan kuralları
(`api/app/recommend/features.py`). Kural yine: okunamayan özellik puan almaz (tahmin yok).

| Kategori | Özellik (katalogdaki adı) | 0–100 kuralı |
|---|---|---|
| Makyaj | Kalıcılık | 4 saat → 0, 24 saat → 100 (doğrusal) |
| | Ton sayısı | 2 → 0, 40 → 100 (logaritmik: 2→4 ton farkı, 20→40 farkı kadar değerli) |
| | Suya dayanıklı | Evet 100 · Hayır 0 |
| Cilt bakımı | Etken madde | Bilinen etken sayısı: 0 → 20, 1 → 60, 2 → 80, 3+ → 100 (hyaluronik asit, niasinamid, seramid, retinol, C vitamini, salisilik asit…) |
| | Hacim | 15 ml → 0, 200 ml → 100 (logaritmik) |
| | SPF | Yok 0 · SPF 50 → 100 (doğrusal). Başlangıç ağırlığı 0,3: her ürünün işi değil; "yaz", "günlük" ya da "SPF" isteğiyle artar |
| | Dermatolojik test | Evet 100 · Hayır 0 |
| | Parfüm | Parfümsüz 100 · Parfümlü 30 |
| Giyim | Kumaş | Doğal lif oranı: "%60 pamuk %40 polyester" → 60 (pamuk, keten, yün, ipek ×1; modal ×0,7; viskon ×0,6) |
| | Gramaj | 120 g/m² → 0, 320 g/m² → 100 (kalınlık / dayanıklılık) |
| | Yıkama | Makinede 100 · Elde 50 · Kuru temizleme 15 |
| | Bedenler | Beden sayısı: 1 → 0, 8 → 100 |
| Ayakkabı | Üst malzeme | Hakiki deri 90 · Süet/nubuk 80 · Tekstil/file/örgü 70 · Suni deri 40 |
| | Taban | Kauçuk 85 · EVA 70 · Poliüretan 65 · Termo/PVC 45 |
| | Yastıklama | Jel/köpük/air 90 · Standart/var 60 · Yok 10 |
| | Su geçirmezlik | Var (Gore-Tex) 100 · Yok 0 |
| | Ağırlık | Tek ayakkabı 200 g → 100, 700 g → 0 (hafif = iyi) |
| | Numaralar | "36-45" → numara sayısı; 1 → 0, 8+ → 100 |

**Aynı amaç, farklı kategori:** "koşu" kulaklıkta suya dayanıklılığı, ayakkabıda yastıklama (×3) ve hafifliği (×2) öne çıkarır;
"kış" giyimde kumaş kalınlığını (×2,5), ayakkabıda su geçirmezliği (×3). Kategoriye özel çarpanlar `weights.CATEGORY_PURPOSE_MULTIPLIERS`'ta.

**Zorunlu özellikler** (ürün elenir): cilt tipi (ürünün "Cilt tipi" alanı o tipi ya da "tüm ciltler"i içermeli), SPF / SPF 50,
parfümsüz, vegan, mat, uzun süre kalıcı (≥ 12 saat), pamuklu / keten / yün, hakiki deri, su geçirmez, beden ("M", "38") ve
numara ("42", ürünün numara aralığında). Ürünün o alanı hiç yoksa ürün elenmez (bilgi yoksa tahmin yok). "Hassas cilt" gibi
istekler ayrıca ağırlığı da değiştirir (parfümsüzlük ×3, dermatolojik test ×2).

**Bilinen sınır:** Makyajda türler (ruj, fondöten, maskara) aynı kategoride kıyaslanır; ruj ile fondöten fiyatı arasındaki fark
F/P'nin "fiyat verimliliği" kısmını etkiler. Kalıcılık ve ton sayısı türler arasında karşılaştırılabildiği için şimdilik böyle bırakıldı.
