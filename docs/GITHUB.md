# ALTIVIA – GitHub Çalışma Düzeni

**Repo linki:** https://github.com/minaacaliskan/altivia

## Depo yapısı (monorepo)
```
altivia/
├── mobile/          ← Expo + React Native uygulaması
├── api/             ← Python + FastAPI analiz servisi
├── supabase/        ← migration ve seed dosyaları
├── docs/            ← bu C bölümü: YOL_HARITASI.md, TEKNOLOJILER.md, roadmap/
├── .cursor/rules/   ← yapay zekâ kural dosyaları
├── CLAUDE.md
├── .gitignore
└── README.md
```

## 1. Depoyu ilk kez oluşturma (komut satırı gerekmez)
1. https://github.com adresinde giriş yapın → sağ üstte **+** → **New repository**.
2. Name: `altivia` · **Public** · "Add a README file" işaretlemeyin → **Create repository**.
3. **uploading an existing file** bağlantısına tıklayın.
4. Bu C bölümü dosyalarını sürükleyip bırakın.
5. Commit mesajı: `faz-1: yol haritası ve kural dosyaları` → **Commit changes**.

> `.cursor` klasörü görünmezse: Dosya Gezgini → Görünüm → **Gizli öğeler**.

## 2. Düzenli çalışma (Git ile – Faz 3'ten itibaren)
```bash
git clone https://github.com/minaacaliskan/altivia.git
cd altivia
git checkout -b faz-3-ekranlar      # her faz için ayrı dal
# ... değişiklik yap ...
git add .
git commit -m "faz-3: ana sayfa ve asistan ekranı eklendi"
git push -u origin faz-3-ekranlar
# GitHub'da Pull Request aç → kontrol et → main'e birleştir (merge)
```

## 3. Kurallar
- **Her çalışma gününün sonunda** en az bir commit + push.
- Commit mesajı: `faz-N: ne yapıldı` (Türkçe, kısa, anlamlı).
  - ✅ `faz-6: /analyze uç noktasına bütçe doğrulaması eklendi`
  - ❌ `update`, `düzeltme`, `son hali`
- Her faz için bir dal (`faz-N-konu`) ve faz bitince Pull Request ile `main`'e birleştirme.
- Faz bitince ilgili `docs/roadmap/faz-N.md` TODO'ları `[x]` yapılır ve aynı PR'a eklenir.
- **GitHub Issues:** her TODO maddesi bir issue; her faz bir **Milestone** (Faz 1 … Faz 10).
- **GitHub Projects** panosu: Yapılacak / Yapılıyor / Bitti sütunları.
- Ayarlar → Code security: **Secret scanning** ve **Dependabot alerts** açık.
- Final teslimde sürüm etiketi: `v1.0.0`.

## 4. `.gitignore` (repoya asla girmeyecekler)
```
# gizli bilgiler
.env
.env.*
!.env.example
# mobil
node_modules/
.expo/
dist/
*.apk
*.aab
*.ipa
# python
__pycache__/
.venv/
venv/
# sistem
.DS_Store
Thumbs.db
```

## 5. İlerleme kaydı
| Tarih | Faz | Yapılan iş / commit |
|---|---|---|
| 13.12.2026 | Faz 1 | Depo oluşturuldu, yol haritası yüklendi |
| 15.12.2026 | Faz 1 | Klasör yapısı, kullanıcı hikâyeleri, gereksinimler, mimari, veri modeli, API sözleşmesi, faz raporu (PR #1) |
| 19.12.2026 | Faz 8 | Veri kaynağı araştırması, `api/sources/` adaptörleri, fiyat güncelleme işi, kaynak durumu, fiyat durum rozetleri, Veri kaynakları ekranı |
| 21.12.2026 | Faz 10 | Mobil testler, ek RLS testleri, 8 hata düzeltmesi, test raporu, teknik rapor, sunum |
| … | … | … |
