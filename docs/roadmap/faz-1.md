# Faz 1 – Proje Analizi, Gereksinimler ve Teknik Mimari

**Amaç:** Ne yapılacağını netleştirmek, mimariyi ve veri modelini çizmek, çalışma ortamını kurmak.
**Süre:** 1 hafta · **Durum:** ✅ Tamamlandı (16 Aralık 2026)
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/00-genel.mdc` + `01-guvenlik.mdc`

## TODO – Analiz
- [x] Proje önerisini yaz (problem, amaç, hedef kullanıcı, özellikler, takvim)
- [x] Konsept prototiple fikri doğrula (HTML prototip: istek analizi, alternatif, F/P)
- [x] Kullanıcı hikâyeleri yaz (en az 10): "Bir öğrenci olarak 20.000 TL altı telefon önerisi istiyorum…"
- [x] Gereksinim listesi: **zorunlu** (MVP) / **olursa iyi** / **kapsam dışı** olarak ayır
- [x] Öneri metnindeki 8 özelliği (5.1–5.8) MVP'ye göre önceliklendir

## TODO – Mimari
- [x] Teknolojileri ve sürümleri belirle → `TEKNOLOJILER.md`
- [x] Mimari şemayı çiz (mobil ↔ Supabase ↔ FastAPI ↔ LLM ↔ veri kaynakları)
- [x] Veri modeli taslağı: `products`, `stores`, `offers` (fiyat kayıtları), `favorites`, `price_alerts`, `profiles`, `searches`
- [x] `offers` tablosunda zorunlu alanlar: ürün, satıcı, fiyat, para birimi, ürün linki, `checked_at`, `source`, `is_demo`
- [x] API sözleşmesi taslağı: `/analyze`, `/recommend`, `/compare` istek/cevap JSON örnekleri

## TODO – Ortam ve süreç
- [x] Yol haritasını fazlara böl, her fazı ayrı dosyaya yaz (`roadmap/`)
- [x] 4 ilkeyi kural dosyalarına yaz (`.cursor/rules/`, `CLAUDE.md`)
- [x] Node.js 24 LTS kuruldu (16.12.2026, `node -v` ve `npm -v` doğrulandı; PowerShell betik izni açıldı). Python 3.14 → Faz 6 başında; Git gerekmiyor (commit'leri Claude yapıyor). Kontrol listesi: `docs/analiz/06-ortam-kurulumu.md`
- [x] GitHub'da `altivia` deposunu oluştur (https://github.com/minaacaliskan/altivia); klasör yapısı: `mobile/`, `api/`, `supabase/`, `docs/`
- [x] Bu C bölümü dosyalarını `docs/` altına yükle (ilk commit)

## Teslim çıktısı
> Belgeler: `docs/analiz/01…06` · Rapor: `docs/analiz/faz-1-rapor.md`
- Gereksinim belgesi, mimari şema, veri modeli taslağı, çalışan GitHub deposu

## 4 İlke Kontrolü
- [x] **Güvenlik:** Hangi anahtarın nerede duracağı (mobil: anon key / sunucu: LLM + service key) mimaride yazılı
- [x] **Performans:** Hedef süreler (açılış < 2 sn, arama < 1 sn, öneri < 6 sn) gereksinimlere eklendi
- [x] **UX:** Kullanıcı hikâyeleri gerçek senaryolardan (öğrenci, kısıtlı bütçe) yazıldı
- [x] **Tasarım:** Ekran listesi çıkarıldı, Faz 2'ye girdi hazır
