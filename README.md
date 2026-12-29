# ALTIVIA – C Bölümü: Yol Haritası (Roadmap)

**Proje:** ALTIVIA – Yapay Zekâ Destekli Akıllı Alışveriş ve Ürün Alternatifi Öneri Uygulaması
**Proje türü:** Üniversite dönem sonu / final projesi
**Platform:** Mobil uygulama (Android ve iOS hedefli)
**Öğrenci:** Mina Çalışkan – 26019921010
**Bölüm / Program:** Bartın Üniversitesi – Yapay Zekâ Operatörlüğü
**Slogan:** Daha Akıllı Alışveriş, Daha Uygun Fiyat.
**Temel yaklaşım:** "Sadece daha ucuzunu değil, senin için daha mantıklısını bul."

Bu klasör yalnızca C bölümünde istenen maddeleri içerir. Fazlar, proje önerisindeki
**"11. Geliştirme Takvimi"** ile birebir aynı 10 aşamadır.

**Uygulama nasıl kullanılır?** → [Kullanım Kılavuzu](docs/KULLANIM_KILAVUZU.md) · [PDF](KULLANIM_KILAVUZU.pdf)

## C maddeleri ve karşılık gelen dosyalar

| Madde | İstenen | Dosya(lar) |
|---|---|---|
| a | Faz faz TODO tarzında `.md` yol haritası | `docs/YOL_HARITASI.md` |
| b | Teknolojiler ve sürümleri | `docs/TEKNOLOJILER.md` |
| c | Token dostu: her faz ayrı dosya | `docs/roadmap/faz-1.md` … `docs/roadmap/faz-10.md` |
| d | 4 ilke: (i) Güvenlik, (ii) Performans ve Hız, (iii) UX, (iv) Front-End Tasarım Kalitesi | `docs/YOL_HARITASI.md` → "Öncelikli 4 İlke"; her fazın sonundaki "4 İlke Kontrolü"; `.cursor/rules/*.mdc`; `CLAUDE.md` |
| e | GitHub'a yükleme ve düzenli çalışma | `docs/GITHUB.md` — Repo: https://github.com/minaacaliskan/altivia |
| Ek | Yol haritası hazırlanırken yapay zekâ ile yapılan sohbet | `docs/yol_haritası_sohbeti.docx` |

## Klasör yapısı

```
altivia/
├── README.md                    ← içindekiler (bu dosya)
├── CLAUDE.md                    ← (d) Claude için kural dosyası
├── .cursor/rules/               ← (d) Cursor için kural dosyaları (00–04)
├── .gitignore
├── mobile/                      ← Expo + React Native uygulaması (Faz 3)
├── api/                         ← Python + FastAPI analiz servisi (Faz 6)
├── supabase/                    ← migration ve seed dosyaları (Faz 4)
└── docs/                        ← C bölümü belgeleri
    ├── YOL_HARITASI.md          ← (a) ana yol haritası + (d) 4 ilke
    ├── TEKNOLOJILER.md          ← (b) teknolojiler ve sürümler
    ├── GITHUB.md                ← (e) GitHub çalışma düzeni
    ├── roadmap/                 ← (c) her faz ayrı dosya: faz-1.md … faz-10.md
    └── yol_haritası_sohbeti.docx ← yapay zekâ sohbeti
```

> `.cursor` klasörü nokta ile başladığı için Windows'ta gizli görünebilir:
> Dosya Gezgini → Görünüm → **Gizli öğeler** seçeneğini açın.
