# Faz 1 Raporu – Proje Analizi, Gereksinimler ve Teknik Mimari

**Tarih:** 15 Aralık 2026 · **Dal:** `faz-1-analiz` · **PR:** https://github.com/minaacaliskan/altivia/pull/1
**Durum:** ✅ Onaylandı (16 Aralık 2026), `main`'e birleştirildi · Tek açık madde: geliştirici bilgisayarında kurulum doğrulaması

## 1. Ne yapıldı?

| Adım | Çıktı | Durum |
|---|---|---|
| 0 | Depo düzeni: `mobile/`, `api/`, `supabase/`, `docs/`; C bölümü `docs/` altına taşındı, yollar güncellendi | ✅ |
| 1 | `01-kullanici-hikayeleri.md` – 3 persona, 17 hikâye, 13 ekranlık liste | ✅ Onaylandı |
| 2 | `02-gereksinimler.md` – MVP tanımı, 5.1–5.8 önceliklendirme, 22 zorunlu + 6 olursa iyi gereksinim, kapsam dışı, performans hedefleri | ✅ Onaylandı |
| 3 | `03-mimari.md` – genel şema, anahtarlar tablosu, yetki modeli, `/recommend` akışı | ✅ Onaylandı |
| 4 | `04-veri-modeli.md` – 8 tablo, `offers` zorunlu alanları, RLS, indeksler, `search_products` RPC | ✅ Onaylandı |
| 5 | `05-api-sozlesmesi.md` – `/analyze`, `/recommend`, `/compare`, `/account`, `/health`; hata biçimi; JSON örnekleri | ✅ Onaylandı |
| 6 | `06-ortam-kurulumu.md` – kurulum kontrol listesi | ⏳ **Geliştiricinin bilgisayarında yapılacak** |

## 2. Faz 1 TODO durumu (`docs/roadmap/faz-1.md`)
- Analiz: 5/5 ✅
- Mimari: 5/5 ✅
- Ortam ve süreç: 4/5 – kalan: **Node.js 24 / Python 3.14 / Git / Cursor kurulumu** (`06-ortam-kurulumu.md`)

## 3. 4 İlke Kontrolü
- [x] **Güvenlik:** Anahtarların yeri `03-mimari.md` §2'de tablo olarak yazılı (mobil: anon key · sunucu: LLM + service key + kaynak anahtarları); RLS ve hesap silme `04-veri-modeli.md` §3'te.
- [x] **Performans:** Hedef süreler `02-gereksinimler.md` §5.1'de ölçüm yöntemiyle (açılış < 2 sn, arama < 1 sn, analiz < 3 sn, öneri < 6 sn).
- [x] **UX:** Hikâyeler gerçek senaryolardan (öğrenci Elif, şüpheci Burak, bekleyebilen veli Ayşe; kısıtlı bütçe, girişsiz deneme, internetsiz kalma).
- [x] **Tasarım:** 13 ekranlık liste ve alt sekme yapısı çıkarıldı → Faz 2'ye girdi hazır.

## 4. Onaylanan kararlar (özet)
- Girişsiz: arama, asistan, detay, karşılaştırma · Girişli: favori, alarm, tasarruf raporu
- Asistan en fazla 5 öneri · Sekmeler: Ana sayfa · Asistan · Favoriler · Profil
- Fiyat alarmı "olursa iyi"; girişsize IP başına 10 istek/dk; sadece e-posta ile giriş
- Arama Supabase'den doğrudan; hesap silme `DELETE /account`; önbellek/hız sınırı ek kütüphanesiz; barındırma Faz 6 başında seçilecek

## 5. Onaylanan kararlar (Adım 4–5, 16 Aralık 2026)
1. `categories` 8. tablo olarak eklendi.
2. Bir ürün satırı = bir varyant (`model_code` ile gruplanır).
3. `offers` silinmeyen fiyat geçmişi; güncel fiyat `current_offers` view'ı.
4. Profilde ad tutulmaz (KVKK) → `faz-4.md` düzeltildi.
5. Arama geçmişi 90 gün sonra silinir.
6. API: JWT isteğe bağlı; `/recommend` `text` **veya** düzenlenmiş `parsed` alır; `/compare` artı/eksileri LLM'siz, kurallarla üretir; yol `/v1` ile sürümlenir.

## 6. Diğer faz dosyalarında yapılan düzeltmeler
- `faz-4.md`: Profilden "ad" çıkarıldı (KVKK kararı).
- `faz-6.md`: "Sadece giriş yapmış kullanıcı" → JWT varsa doğrulanır, girişsize IP başına sınır (H15 kararı).
- `CLAUDE.md`, `00-genel.mdc`, `GITHUB.md`, `README.md`: yollar `docs/` olarak güncellendi.

## 7. Riskler ve açık konular
| Risk | Etki | Önlem / ne zaman |
|---|---|---|
| İzinli canlı veri kaynağı bulunamayabilir | Sunumda yalnız demo veri | Demo veri etiketli ve tam çalışır; Faz 8'de kaynak araştırma raporu teslim çıktısı sayılır |
| Ücretsiz barındırmada soğuk başlatma | İlk öneri 6 sn'yi aşabilir | Faz 6 başında `/health` ile ölçüp seçim; sunum öncesi sunucuyu "uyandırma" |
| İki LLM çağrısı öneri süresini uzatabilir | < 6 sn hedefi | Faz 7'de ölç; gerekirse tek çağrı |
| Proje önerisi metni elimde yok | 5.1–5.8 sırası sohbet dökümünden alındı | Öneri metniyle farklıysa numaralar düzeltilir |

## 8. Sonraki adım
Onayınla: PR #1 `main`'e birleştirilir, `YOL_HARITASI.md`'de Faz 1 ✅ yapılır, **Faz 2 – Marka kimliği ve mobil arayüz tasarımı** başlar
(girdi: `01-kullanici-hikayeleri.md` ekran listesi + `03-kullanici-deneyimi.mdc` + `04-tasarim-kalitesi.mdc`).
