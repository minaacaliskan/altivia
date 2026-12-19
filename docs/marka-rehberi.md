# ALTIVIA – Mini Marka Rehberi

**Slogan:** Daha Akıllı Alışveriş, Daha Uygun Fiyat.
**His:** Sıradan bir alışveriş uygulaması değil, **yapay zekâ asistanı**. Sade kartlar, gradyan vurgu, asistan merkezli akış.

## 1. Logo
Dosyalar `docs/marka/` klasöründe:

| Dosya | Ne için |
|---|---|
| `logo.svg` / `logo-1024.png` | Yuvarlatılmış köşeli logo (tanıtım, sunum, README) |
| `uygulama-simgesi.svg` / `uygulama-simgesi-1024.png` | Mağaza ve Expo `icon` (köşe yuvarlatılmaz, işletim sistemi maskeler) |
| `acilis-ekrani.svg` / `acilis-ekrani.png` | Açılış ekranı (splash), koyu zemin |
| `favicon-48.png` | Web/favicon |

**Yapı:** gradyan kare (indigo → camgöbeği) + beyaz "A" + sağ üstte koyu daire içinde yeşil fiyat düşüş oku.

**Kurallar**
- Logo gerilmez, döndürülmez, yeniden renklendirilmez; gradyan yönü değişmez.
- Çevresinde logo yüksekliğinin en az **¼'ü** kadar boş alan bırakılır.
- En küçük kullanım: **24 px** (altında yalnızca "A" simgesi).
- Ad her yerde büyük harfle yazılır: **ALTIVIA**.
- Yeşil ok yalnızca "fiyat düşüşü" anlamı taşır; başka yerde süs olarak kullanılmaz.

## 2. Renkler
Tek kaynak `mobile/theme/theme.ts` olacak (Faz 3). Bileşenlerde sabit renk yazılmaz.

| Belirteç | Koyu tema | Açık tema | Kullanım |
|---|---|---|---|
| `bg` | `#0B1020` | `#F6F7FB` | Ekran zemini |
| `surface` | `#131A30` | `#FFFFFF` | Kart |
| `surface2` | `#1A2340` | `#EEF0F8` | İç içe kart, giriş alanı |
| `border` | `#27325A` | `#D5D9EC` | Kenarlık |
| `text` | `#E8ECFF` | `#0B1020` | Ana metin |
| `textMuted` | `#8F9AC4` | `#4A5578` | İkincil metin |
| `primary` | `#6C5CE7` | `#5B4BD5` | Birincil buton, vurgu |
| `accent` | `#22D3EE` | `#0E7490` | İkincil vurgu, odak halkası, "Demo veri" rozeti |
| `saving` | `#34D399` | `#047857` | Fiyat düşüşü, tasarruf, "Güncel" fiyat rozeti |
| `warning` | `#FBBF24` | `#92400E` | Eski fiyat (güncel olmayabilir) |
| `danger` | `#F87171` | `#B91C1C` | Hata, fiyat artışı |

Not: Açık temada `accent`, `saving` ve `warning` koyu tema değerlerinden **bilerek daha koyu** seçildi; açık zeminde 4.5:1 kontrastı ancak böyle sağlanıyor.

### Kontrast sonuçları (WCAG AA, hesaplandı)
| Çift | Koyu | Açık |
|---|---|---|
| `text` / `bg` | 16.11 | 17.68 |
| `textMuted` / `surface2` (en zayıf zemin) | 5.59 | 6.45 |
| `accent` / `surface` | 9.54 | 5.36 |
| `saving` / `surface` | 8.97 | 5.48 |
| `warning` / `surface` | 10.33 | 7.09 |
| `danger` / `surface` | 6.23 | 6.47 |
| Beyaz metin / `primary` (buton) | 4.86 | 6.15 |
| `primary` / `bg` (yalnızca büyük metin ve simge, ≥ 3:1) | 3.90 | 5.75 |

Bütün metin çiftleri ≥ 4.5:1. **Tek sınırlama:** koyu temada `primary` rengi küçük metin rengi olarak kullanılmaz (3.90:1); yalnızca dolgu (buton, rozet zemini), büyük metin ve simge için kullanılır. Küçük vurgu metni için `accent` kullan.

Kenarlık (`border`) süs amaçlıdır. Giriş alanının sınırı tek ayırt edici işaretse (zemin ile fark yoksa) en az 3:1 olmalı; bunu Faz 3'te `Input` bileşeninde ayrıca kontrol et.

Renk tek başına bilgi taşımaz: fiyat düştü = yeşil + ↓ oku; fiyat arttı = kırmızı + ↑ oku.

## 3. Tipografi
Sistem yazı tipi (Android: Roboto, iOS: SF); ek yazı tipi yüklenmez (açılış hızı için).

| Belirteç | Boyut | Satır yüksekliği | Kalınlık | Nerede |
|---|---|---|---|---|
| `caption` | 12 | 16 | normal | Güncellik zamanı, rozet, yardımcı not |
| `bodySmall` | 14 | 20 | normal | İkincil metin, satıcı adı |
| `body` | 16 | 24 | normal | Gövde, sohbet balonu |
| `title` | 20 | 28 | kalın | Kart ve bölüm başlığı |
| `headline` | 24 | 32 | kalın | Ekran başlığı, fiyat vurgusu |
| `display` | 32 | 40 | kalın | Büyük fiyat, tasarruf toplamı |

- Sistem yazı boyutu büyütüldüğünde metin taşmamalı (`allowFontScaling` açık, satır sayısı sınırı yerine esnek yükseklik).
- Fiyatlar `tr-TR` biçiminde: `24.999 TL`.

## 4. Ölçüler
- Boşluk: 4 · 8 · 12 · 16 · 24 · 32
- Köşe yarıçapı: 8 (küçük) · 16 (kart) · 999 (rozet)
- Dokunma alanı: en az 44×44 pt
- Animasyon: 150–300 ms

## 5. Ton ("sen" dili)
- Kısa, samimi, saygılı. Resmî ve soğuk olmaz; aşırı da şakacı olmaz.
- Önce ne olduğunu, sonra ne yapılacağını söyle.

| Yerine | Şunu yaz |
|---|---|
| "Bir hata oluştu." | "İnternet bağlantın yok. Tekrar dene." |
| "Sonuç bulunamadı." | "Bu bütçeyle sonuç çıkmadı. Bütçeyi biraz artırmayı dene." |
| "Fiyat güncel." (kanıtsız) | "3 saat önce kontrol edildi" |
| "F/P skoru: 8.7" | "Fiyat/performans: 8.7 (?)" – "?" dokununca nasıl hesaplandığını açıklar |

- Teknik terimler (RAM, F/P) bir cümleyle açıklanır.
- Asistan emin değilse tahmin etmez, tek bir netleştirme sorusu sorar.
- Demo veri her zaman "Demo veri" rozetiyle belirtilir; güncel fiyat izlenimi verilmez.
- Fiyat durumu üç rozetle ayrılır (Faz 8): **Güncel** (`saving`) · **Eski fiyat** (`warning`, fiyat gri) · **Demo veri** (`accent`).
  Rozet zemini rengin %16'sı (koyu tema), %10'u (açık tema; küçük yazı beyaz kartta ≥ 4,5:1 kalsın diye).

## 6. Görseller ve animasyon (performans sınırları)
- Ürün görselleri: en fazla **800 px** genişlik, **100 KB**, WebP/JPEG. Listede küçük resim (en fazla 200 px) kullanılır, `expo-image` ile önbelleğe alınır ve ekrana yaklaşınca yüklenir.
- Uygulama simgesi ve splash dışında paketin içine büyük görsel konmaz.
- Animasyonlar 150–300 ms; yüklenirken iskelet (skeleton) gösterilir, ağır/sürekli animasyon yok. Sistem "hareketi azalt" ayarı açıksa animasyon kapatılır.
