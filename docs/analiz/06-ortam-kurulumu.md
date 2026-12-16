# ALTIVIA – Geliştirme Ortamı Kurulum Kontrolü (Faz 1 · Adım 6)

**İlgili TODO:** `docs/roadmap/faz-1.md` → "Node.js 24 LTS, Python 3.14, Git, VS Code/Cursor kur"
**Kim yapar:** Geliştirici, kendi Windows bilgisayarında. Sürümler `docs/TEKNOLOJILER.md`'den.

## Kontrol listesi

Her satır için **PowerShell**'i aç, komutu yaz, çıktıyı "Beklenen" sütunuyla karşılaştır.

| # | Araç | Nereden | Kontrol komutu | Beklenen |
|---|---|---|---|---|
| 1 | Node.js 24 LTS | nodejs.org → "LTS" Windows Installer (.msi) | `node -v` | `v24.x.x` (en az **24.3**) |
| 2 | npm | Node ile gelir | `npm -v` | `11.x` veya üstü |
| 3 | Python 3.14 | python.org → Windows installer. Kurulumda **"Add python.exe to PATH"** kutusunu işaretle | `py -3.14 --version` | `Python 3.14.x` |
| 4 | Git | git-scm.com → Windows | `git --version` | `git version 2.4x…` |
| 5 | Git kimliği | – | `git config --global user.name` ve `user.email` | Adın ve GitHub e-postan |
| 6 | Cursor (veya VS Code) | cursor.com | Uygulama açılıyor mu? | Açılıyor |
| 7 | Expo Go | Telefonun uygulama mağazası | Uygulama açılıyor mu? | **SDK 58** destekli sürüm |

Git kimliği boşsa:
```powershell
git config --global user.name "Adın Soyadın"
git config --global user.email "github-e-postan@ornek.com"
```

## Sık sorunlar
- **`node` / `py` tanınmıyor:** Kurulumdan sonra PowerShell'i kapatıp yeniden aç. Yine olmazsa kurulumu "Add to PATH" seçiliyken tekrarla.
- **Node sürümü 24.3'ten düşük:** nodejs.org'dan güncel 24 LTS'yi kur; Expo SDK 58 daha eskisinde çalışmaz.
- **Birden fazla Python var:** Proje komutlarında her zaman `py -3.14` kullan (Faz 6'da sanal ortam bununla kurulur).

## Sonuç
Yedi satırın hepsi beklenen sonucu verince `faz-1.md` içindeki kurulum maddesi `[x]` yapılır.
Çıktıları (ekran görüntüsü veya metin) sohbete yapıştırman yeterli; işaretlemeyi ve commit'i ben yaparım.

> Not: Bu oturum bilgisayarındaki dosyaları okuyabiliyor ama komut çalıştıramıyor; bu yüzden kurulumu senin yerine doğrulayamıyorum.
