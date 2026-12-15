# ALTIVIA – Gereksinim Listesi ve Özellik Önceliklendirme (Faz 1 · Adım 2)

**Durum:** 🟡 Onay bekliyor · **İlgili TODO:** `docs/roadmap/faz-1.md` → "Gereksinim listesi" + "8 özelliği MVP'ye göre önceliklendir"
**Girdi:** `01-kullanici-hikayeleri.md` (H1–H17, onaylı)

## MVP tanımı
MVP, **final sunumunda canlı gösterilecek uçtan uca akıştır**:
> Kullanıcı asistana doğal dilde isteğini yazar → asistan ne anladığını gösterir → bütçeye uygun, F/P puanlı ve gerekçeli öneriler gelir → ürün detayında satıcı fiyatları (kaynak + zaman) görülür → 2–3 ürün karşılaştırılır → beğenilen ürün favoriye eklenir.

Bu akış demo veriyle (etiketli) de, izinli canlı veriyle de çalışabilmeli.

## 1. Özelliklerin önceliklendirilmesi (5.1–5.8)

| Öncelik | Özellik | Sınıf | Faz | Gerekçe |
|---|---|---|---|---|
| P1 | **5.1** Yapay zekâ asistanı | Zorunlu (MVP) | 6 | Projenin kimliği; "asistan merkezli" akışın kalbi |
| P1 | **5.2** Akıllı alternatif bulma | Zorunlu (MVP) | 7 | Akakçe/Cimri'den farkı yaratan özellik |
| P1 | **5.4** F/P değerlendirmesi | Zorunlu (MVP) | 7 | Öneriler bu puanla sıralanır; açıklanabilirlik şartı |
| P1 | **5.3** Fiyat karşılaştırma | Zorunlu (MVP) | 5 | Önerinin güvenilirliği için satıcı fiyatı + zaman şart |
| P2 | **5.5** Ürün karşılaştırma | Zorunlu (MVP) | 5 | Karar anı; veri zaten var, maliyeti düşük |
| P2 | **5.7a** Favoriler | Zorunlu (MVP) | 9 | Basit, giriş/RLS'i sunumda göstermeyi sağlar |
| P3 | **5.7b** Fiyat takibi + bildirim | Olursa iyi | 9 | Zamanlanmış iş + push altyapısı ister; canlı veri olmadan anlamı zayıf |
| P3 | **5.8** Tasarruf raporu | Olursa iyi | 9 | Basit hâli (alternatif farkı) kolay; MVP'ye engel değil |
| P4 | **5.6** Yorum analizi | Olursa iyi | 9 | İzinli yorum verisi bulunamayabilir; yoksa "mevcut değil" yazılır |

> **Not:** 5.7 ikiye bölündü: favoriler MVP'de, fiyat alarmı/bildirim "olursa iyi". Takvim sıkışırsa ilk P4, sonra P3 ertelenir; P1–P2 ertelenmez.

## 2. Zorunlu (MVP) fonksiyonel gereksinimler

| Kod | Gereksinim | Hikâye |
|---|---|---|
| FR-01 | Kullanıcı en fazla 500 karakterlik Türkçe doğal dil isteği yazabilir | H1 |
| FR-02 | Sistem istekten kategori, bütçe (min/max), kullanım amaçları, istenmeyenler ve varsa referans ürünü çıkarır | H1, H2 |
| FR-03 | Çıkarılan bilgiler düzenlenebilir etiketlerle gösterilir; değişiklik önerileri yeniden hesaplatır | H3 |
| FR-04 | Kategori veya bütçe belirsizse tek bir netleştirme sorusu, buton seçenekleriyle sorulur | H4 |
| FR-05 | Aynı sohbette önceki kategori/bütçe hatırlanır ("daha ucuz olsun"); "Yeni arama" bağlamı sıfırlar | H5 |
| FR-06 | Asistan bütçeyi aşmayan en fazla 5 ürün önerir, F/P puanına göre sıralı | H1 |
| FR-07 | Referans ürün verilirse benzerlik % ve tasarruf (TL) ile daha ucuz alternatifler önerilir; zayıf kaldığı yön yazılır | H2 |
| FR-08 | F/P puanı kurallı formülle hesaplanır; formül ve ağırlıklar "?" ile açıklanır | H8 |
| FR-09 | Her öneride "Neden bu ürün?" gerekçesi; içindeki her ürün/fiyat/özellik veritabanıyla eşleşir | H9 |
| FR-10 | LLM çalışmazsa veya 10 sn'de cevap vermezse kurallı yedek analiz/öneri döner | H1 |
| FR-11 | Ürün adı/markayla metin araması; kategori, fiyat aralığı, marka filtresi; fiyat ve F/P sıralaması | H1, H15 |
| FR-12 | Ürün detayı: teknik özellikler (eksikse "Bilgi yok") ve satıcı fiyat listesi | H6 |
| FR-13 | Her fiyatta satıcı, fiyat, para birimi, son kontrol zamanı ve kaynak; 7 günden eskisi uyarılı | H6 |
| FR-14 | Fiyat karşılaştırması yalnızca aynı model (mümkünse aynı varyant) üzerinden | H6 |
| FR-15 | "Satıcıya git" yalnızca izinli alan adlarını uygulama içi tarayıcıda açar | H6 |
| FR-16 | Aynı kategoriden 2–3 ürün yan yana karşılaştırılır; en iyi değer vurgulu; artılar/eksiler | H7 |
| FR-17 | Demo kayıtlar (`is_demo`) her yerde "Demo veri" rozetiyle gösterilir | H10 |
| FR-18 | E-posta + şifre ile kayıt/giriş (Supabase Auth); arama, asistan, detay, karşılaştırma girişsiz | H15 |
| FR-19 | Girişli kullanıcı favori ekler/çıkarır; favorilerde güncel en düşük fiyat ve değişim oku | H11 |
| FR-20 | Hesap silme: onaydan sonra kullanıcıya ait tüm kayıtlar silinir | H16 |
| FR-21 | Boş, yükleniyor, hata ve çevrimdışı durumları için ayrı, yönlendirici ekranlar | H17 |
| FR-22 | Açık ve koyu tema; varsayılan sistem teması | – |

## 3. Olursa iyi gereksinimler

| Kod | Gereksinim | Hikâye |
|---|---|---|
| FR-30 | Hedef fiyat belirleme; fiyat altına düşünce push bildirimi (günde en fazla 1) | H12 |
| FR-31 | Fiyat geçmişi grafiği (son 30 gün, desteklenen kaynaklarda) | H12 |
| FR-32 | Tasarruf raporu: olası tasarruf ve varsayımlar | H13 |
| FR-33 | İzinli yorumlardan olumlu/olumsuz özet | H14 |
| FR-34 | Favorilerin çevrimdışı önbellekten gösterimi | H17 |
| FR-35 | Arama geçmişi (`searches`) ve son aramalardan devam | – |

## 4. Kapsam dışı (bu projede yapılmayacak)
- Uygulama içinden satın alma, ödeme, sepet
- İzinsiz web kazıma (scraping) – yasal ve etik nedenle **hiçbir fazda** yok
- Satıcı paneli, satıcıların ürün yüklemesi
- Kullanıcının uygulama içinde yorum/puan yazması
- Fotoğrafla veya barkodla ürün arama
- Kupon, kampanya ve indirim kodu takibi
- Web sürümü, tablet için özel arayüz, Türkçe dışı dil
- Sosyal giriş (Google/Apple) – e-posta yeterli; zaman kalırsa değerlendirilir
- Kişiselleştirilmiş reklam, kullanıcı verisinin üçüncü taraflarla paylaşımı

## 5. Fonksiyonel olmayan gereksinimler

### 5.1 Performans ve hız (`02-performans-hiz.mdc`)
| Kod | İşlem | Hedef | Ölçüm |
|---|---|---|---|
| NFR-P1 | Açılış → kullanılabilir ana ekran | **< 2 sn** | Orta seviye Android, Expo üretim derlemesi |
| NFR-P2 | Ürün araması | **< 1 sn** | Sunucu yanıtı + listeleme |
| NFR-P3 | İhtiyaç analizi (`/analyze`) | **< 3 sn** | API süresi |
| NFR-P4 | Öneri (`/recommend`) | **< 6 sn**, 10 sn'de zaman aşımı + yedek | API süresi |
| NFR-P5 | Liste kaydırma | 60 fps, 1000 ürünlük listede takılma yok | Performans izleyici |
| NFR-P6 | Aynı istek tekrarı | 10 dk önbellek, ikinci LLM çağrısı yok | Sunucu kaydı |

### 5.2 Güvenlik ve gizlilik (`01-guvenlik.mdc`)
- NFR-G1: LLM ve `service_role` anahtarları yalnızca `api/` sunucusunda; mobilde sadece anon key.
- NFR-G2: Kullanıcı tablolarında RLS; oturum `expo-secure-store`'da.
- NFR-G3: API her istekte Supabase JWT'sini doğrular; `/analyze` ve `/recommend` için kullanıcı başına dakikada 10 istek. Girişsiz kullanım için IP başına aynı sınır.
- NFR-G4: Tüm girdiler Pydantic ile doğrulanır; LLM çıktısı JSON şemasıyla doğrulanır.
- NFR-G5: KVKK: yalnızca e-posta tutulur; LLM'e kişisel veri gönderilmez; hesap silme tüm kayıtları siler.

### 5.3 Veri dürüstlüğü
- NFR-V1: Ürün/fiyat yalnızca resmî API, satış ortaklığı veya izinli veri akışından; yoksa etiketli demo veri.
- NFR-V2: Eksik veri tahmin edilmez, "Bilgi yok" yazılır.
- NFR-V3: Her fiyat kaydında `source` ve `checked_at` zorunlu.

### 5.4 Kullanıcı deneyimi ve erişilebilirlik (`03-kullanici-deneyimi.mdc`)
- NFR-U1: Tüm metin Türkçe, "sen" dili; fiyat `24.999 TL`, tarih göreli.
- NFR-U2: Ana sayfadan öneriye en fazla 2 adım.
- NFR-U3: Dokunma alanı ≥ 44×44 pt; `accessibilityLabel`; sistem yazı boyutunda taşma yok; bilgi yalnızca renkle verilmez.

### 5.5 Tasarım ve platform (`04-tasarim-kalitesi.mdc`)
- NFR-T1: Tek tasarım sistemi (`theme.ts`); WCAG AA kontrast (≥ 4.5:1), açık ve koyu temada.
- NFR-T2: Android ve iOS; Expo Go'da çalışır; 5" ve 6.7" ekranlarda taşma yok.

## Onay için açık kararlar
1. **Fiyat alarmı "olursa iyi":** Bildirim altyapısı ve zamanlanmış iş gerektirdiği için MVP dışında tuttum; favoriler MVP'de. Uygun mu?
2. **Girişsiz kullanıcıya hız sınırı:** LLM maliyetini korumak için girişsiz kullanıcıya IP başına dakikada 10 istek. Uygun mu?
3. **Sosyal giriş kapsam dışı:** Sadece e-posta + şifre. Uygun mu?
