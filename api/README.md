# api/

Yapay zekâ ve ürün analiz servisi: Python 3.14, FastAPI 0.168.0 (`/v1/analyze` Faz 6, `/v1/recommend` Faz 7'de hazır; `/compare` Faz 5).
LLM ve Supabase service anahtarları yalnızca burada, ortam değişkeni olarak durur.

## İlk kurulum (bir kez)
```bash
cd api
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # sonra .env içine kendi değerlerini yaz (repoya GİTMEZ)
```

**Windows (PowerShell):** `python -m venv .venv` · `.venv\Scripts\activate` · `copy .env.example .env` · `notepad .env`
("running scripts is disabled" hatasında önce: `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`)

## En kolay yol (Windows): tek komut
Proje klasöründeki `baslat.ps1` eski sunucu/Expo'yu kapatır, kodu günceller, bilgisayarın IP'sini
`mobile/.env`'e yazar, sunucuyu ayrı pencerede ve Expo'yu (önbellek temiz) açar:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force; & "C:\yol\altivia\baslat.ps1"
```

## Çalıştırma
```bash
cd api && source .venv/bin/activate
fastapi dev app/main.py            # http://localhost:8000  ·  belgeler: http://localhost:8000/docs
```
Telefondan (Expo Go) bağlanmak için: `fastapi dev app/main.py --host 0.0.0.0`, sonra `mobile/.env` içine
`EXPO_PUBLIC_API_URL=http://BILGISAYARIN-IP:8000` (IP: Windows'ta `ipconfig` → IPv4 Address). Telefon ve bilgisayar aynı ağda olmalı.

Yapay zekâ için `api/.env` içinde bir anahtar gerekir: `ANTHROPIC_API_KEY` (Claude, ücretli) ya da `GEMINI_API_KEY` (Google Gemini,
ücretsiz katmanı var). İkisi de doluysa Claude kullanılır. İkisi de boşsa servis **kurallı analizle** çalışır (cevapta `"source": "rules"`).
Anahtarı denemek için: `python -m scripts.check_llm`

## Embedding üretimi (arka plan işi, Faz 7)
Benzer ürün araması için ürün metinlerini vektöre çevirir ve `products.embedding`'e yazar. Kullanıcı isteğinde çalışmaz.
```bash
pip install -r requirements-jobs.txt       # bir kez (fastembed + ONNX, PyTorch yok)
python -m scripts.embed_products           # yalnızca embedding'i olmayan ürünler
python -m scripts.embed_products --all     # hepsini yeniden üret
```
İlk çalıştırmada model (~120 MB) indirilir (`api/.model-cache/`, repoya girmez). Ürün eklenince/değişince tekrar çalıştır.

## Fiyat güncelleme (arka plan işi, Faz 8)
İzinli kaynaklardan fiyatları alır, GTIN / model kodu ile eşleştirir ve `offers`'a **yeni satır** ekler (eski fiyat silinmez).
Kullanıcı isteğinde çalışmaz. Kaynak araştırması: `docs/analiz/08-veri-kaynaklari.md` (şu an izinli canlı kaynak **yok**).
```bash
python -m scripts.update_prices                 # api/sources.json'daki canlı kaynaklar (dosya yoksa bir şey yapmaz)
python -m scripts.update_prices --source demo   # demo mağazaların fiyatlarını yenile (altyapı denemesi, "Demo veri" kalır)
python -m scripts.update_prices --dry-run       # hiçbir şey yazmadan ne yapacağını göster
```
- Fiyat yazıldıysa F/P puanları da yeniden hesaplanır (`--no-score` ile kapatılır).
- Bir kaynağın en kısa aralığı (varsayılan 6 saat) dolmadan tekrar çalışmaz (`--force` yalnızca deneme için).
- Hata olursa eski fiyatlar kalır, mağaza `last_status = error` olur ve uygulamada "güncel olmayabilir" görünür.
- Yeni kaynak: `sources.example.json` → `sources.json` (repoya girmez). `terms_url` + `terms_checked_on` yazılmadan kaynak çalışmaz;
  akış adresi token içeriyorsa `.env`'e yazılır (`location_env`). Mağaza önce `stores` tablosuna eklenmeli (alan adı = `store_domain`).

**6 saatte bir zamanlama (Windows, Görev Zamanlayıcı)** — PowerShell'de bir kez:
```powershell
schtasks /Create /SC HOURLY /MO 6 /TN "ALTIVIA fiyat guncelleme" /TR "cmd /c cd /d C:\yol\altivia\api && .venv\Scripts\python -m scripts.update_prices >> fiyat.log 2>&1"
```
Linux/macOS: `crontab -e` → `0 */6 * * * cd /yol/altivia/api && .venv/bin/python -m scripts.update_prices >> fiyat.log 2>&1`

## Fiyat alarmı bildirimleri (arka plan işi, Faz 9)
Fiyatı hedefin altına düşen alarmlar için telefona **Expo Push** bildirimi gönderir. Kontrol tek SQL sorgusuyla toplu yapılır;
aynı ürün için 24 saatte en fazla 1 bildirim; eski ("güncel olmayabilir") fiyat bildirim tetiklemez.
Sunucu kullanıcı tablolarını doğrudan okuyamaz, yalnızca migration `20261221100000`'deki dar fonksiyonları çağırır.
```bash
python -m scripts.check_alerts             # bildirimleri gönder
python -m scripts.check_alerts --dry-run   # yalnızca ayarları kontrol et
```
- `update_prices` fiyat yazınca bunu kendisi çalıştırır (`--no-alerts` ile kapatılır). Yine de saatte bir ayrıca çalıştırmak iyi olur:
  ```powershell
  schtasks /Create /SC HOURLY /MO 1 /TN "ALTIVIA fiyat alarmi" /TR "cmd /c cd /d C:\yol\altivia\api && .venv\Scripts\python -m scripts.check_alerts >> alarm.log 2>&1"
  ```
  Linux/macOS: `15 * * * * cd /yol/altivia/api && .venv/bin/python -m scripts.check_alerts >> alarm.log 2>&1`
- Expo hesabında "Enhanced push security" açıksa `.env`'e `EXPO_ACCESS_TOKEN` yaz.
- Telefon tarafı: Android'de Expo Go uzaktan bildirimi desteklemez; geliştirme derlemesi gerekir (bkz. `docs/roadmap/faz-9.md`).

## Test
```bash
python -m pytest -q
```
- `tests/test_accuracy.py`: 30 Türkçe cümle, kurallı analiz doğruluğu ≥ %90 kapısı
- `tests/test_llm.py`: şema doğrulama, tekrar deneme, zaman aşımı, prompt enjeksiyonu
- `tests/test_api.py`: JWT, hız sınırı (dakikada 10), önbellek, hata biçimi
- `tests/test_alerts.py`: bildirim metni, 100'erli gönderim, ağ hatasında geri alma, geçersiz cihaz token'ı

## Yapı
| Dosya | Görevi |
|---|---|
| `app/categories.py` | Kategori kaydı: desteklenen kategorilerin tek listesi (yeni kategori eklerken buradan başla) |
| `app/main.py` | Uç noktalar (`/v1/health`, `/v1/analyze`, `/v1/recommend`) |
| `app/auth.py` | İsteğe bağlı Supabase JWT doğrulaması (kimlik yalnızca token'dan) |
| `app/ratelimit.py`, `app/cache.py` | Hız sınırı, 10 dk önbellek (bellek içi, tek süreç) |
| `app/analyze/llm.py` | Claude çağrısı; çıktı şemayla doğrulanır |
| `app/analyze/rules.py` | LLM'siz yedek analiz (anahtar kelime + bütçe çözümleyici) |
| `app/analyze/weights.py` | Amaç → özellik ağırlığı (Faz 7 kullanır) |
| `app/analyze/catalog.py` | `reference_product`'ı katalogda doğrular (yoksa `null`) |
| `app/recommend/features.py` | Özellik metni → 0–100 puan (işlemci, RAM, pil, kamera…) |
| `app/recommend/scoring.py` | Uygunluk, F/P ve benzerlik formülleri (`docs/analiz/07-oneri-puani.md`) |
| `app/recommend/catalog.py` | Adaylar: `recommend_candidates` RPC (tek sorgu, service anahtarıyla) |
| `app/recommend/explain.py` | Yapılandırılmış gerekçe, şablon cümle, LLM cümlesinin uydurma kontrolü |
| `app/recommend/service.py` | `/v1/recommend` akışı (10 sn sınırı içinde) |
| `sources/base.py` | Kaynak arayüzü (`fetch_offers`), kayıt kontrolü, fiyat okuma, istek aralığı |
| `sources/matching.py` | GTIN / model kodu + marka + varyant eşleştirmesi (emin değilse eşleştirmez) |
| `sources/feed.py`, `sources/demo.py` | İzinli ürün akışı (CSV/JSON) ve demo adaptörü |
| `scripts/update_prices.py` | Fiyat güncelleme işi → `offers`, `source_runs`, `stores.last_*` |
| `scripts/check_alerts.py` | Fiyat alarmı kontrolü → Expo Push (Faz 9) |
| `scripts/embed_products.py` | Ürün embedding'leri (multilingual-e5-small) → `products.embedding` |
