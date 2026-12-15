# Faz 1 – Proje Analizi, Gereksinimler ve Teknik Mimari

**Amaç:** Ne yapılacağını netleştirmek, mimariyi ve veri modelini çizmek, çalışma ortamını kurmak.
**Süre:** 1 hafta · **Durum:** 🟡 Devam ediyor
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
- [ ] Veri modeli taslağı: `products`, `stores`, `offers` (fiyat kayıtları), `favorites`, `price_alerts`, `profiles`, `searches`
- [ ] `offers` tablosunda zorunlu alanlar: ürün, satıcı, fiyat, para birimi, ürün linki, `checked_at`, `source`, `is_demo`
- [ ] API sözleşmesi taslağı: `/analyze`, `/recommend`, `/compare` istek/cevap JSON örnekleri

## TODO – Ortam ve süreç
- [x] Yol haritasını fazlara böl, her fazı ayrı dosyaya yaz (`roadmap/`)
- [x] 4 ilkeyi kural dosyalarına yaz (`.cursor/rules/`, `CLAUDE.md`)
- [ ] Node.js 24 LTS, Python 3.14, Git, VS Code/Cursor kur
- [x] GitHub'da `altivia` deposunu oluştur (https://github.com/minaacaliskan/altivia); klasör yapısı: `mobile/`, `api/`, `supabase/`, `docs/`
- [x] Bu C bölümü dosyalarını `docs/` altına yükle (ilk commit)

## Teslim çıktısı
- Gereksinim belgesi, mimari şema, veri modeli taslağı, çalışan GitHub deposu

## 4 İlke Kontrolü
- [ ] **Güvenlik:** Hangi anahtarın nerede duracağı (mobil: anon key / sunucu: LLM + service key) mimaride yazılı
- [ ] **Performans:** Hedef süreler (açılış < 2 sn, arama < 1 sn, öneri < 6 sn) gereksinimlere eklendi
- [ ] **UX:** Kullanıcı hikâyeleri gerçek senaryolardan (öğrenci, kısıtlı bütçe) yazıldı
- [ ] **Tasarım:** Ekran listesi çıkarıldı, Faz 2'ye girdi hazır
