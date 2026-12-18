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

`ANTHROPIC_API_KEY` boşsa servis LLM'siz, **kurallı analizle** çalışır (cevapta `"source": "rules"`).

## Embedding üretimi (arka plan işi, Faz 7)
Benzer ürün araması için ürün metinlerini vektöre çevirir ve `products.embedding`'e yazar. Kullanıcı isteğinde çalışmaz.
```bash
pip install -r requirements-jobs.txt       # bir kez (fastembed + ONNX, PyTorch yok)
python -m scripts.embed_products           # yalnızca embedding'i olmayan ürünler
python -m scripts.embed_products --all     # hepsini yeniden üret
```
İlk çalıştırmada model (~120 MB) indirilir (`api/.model-cache/`, repoya girmez). Ürün eklenince/değişince tekrar çalıştır.

## Test
```bash
python -m pytest -q
```
- `tests/test_accuracy.py`: 30 Türkçe cümle, kurallı analiz doğruluğu ≥ %90 kapısı
- `tests/test_llm.py`: şema doğrulama, tekrar deneme, zaman aşımı, prompt enjeksiyonu
- `tests/test_api.py`: JWT, hız sınırı (dakikada 10), önbellek, hata biçimi

## Yapı
| Dosya | Görevi |
|---|---|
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
| `scripts/embed_products.py` | Ürün embedding'leri (multilingual-e5-small) → `products.embedding` |
