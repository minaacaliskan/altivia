# ALTIVIA – API Sözleşmesi Taslağı (Faz 1 · Adım 5)

**Durum:** ✅ Onaylandı (16 Aralık 2026) · **İlgili TODO:** `docs/roadmap/faz-1.md` → "API sözleşmesi taslağı"
**Girdi:** `02-gereksinimler.md`, `03-mimari.md`, `04-veri-modeli.md` · **Uygulama:** Faz 6 (`/analyze`), Faz 7 (`/recommend`), Faz 5 (`/compare`), Faz 4 (`/account`)

Bu belge mobil uygulama ile analiz servisi (FastAPI) arasındaki sözleşmedir. İki taraf da buna göre yazılır; değişiklik önce burada yapılır.

## 1. Ortak kurallar

| Konu | Kural |
|---|---|
| Adres | `EXPO_PUBLIC_API_URL` + `/v1` (ör. `https://api.ornek.dev/v1/analyze`) |
| Biçim | `Content-Type: application/json; charset=utf-8`, UTF-8 Türkçe |
| Kimlik | `Authorization: Bearer <Supabase JWT>` – **isteğe bağlı** (girişsiz kullanım serbest). Varsa doğrulanır; geçersizse `401`. Kullanıcı kimliği yalnızca JWT'den alınır. |
| Hız sınırı | Dakikada 10 istek (girişli: kullanıcı başına, girişsiz: IP başına). Aşılırsa `429` + `Retry-After` başlığı |
| Girdi | Pydantic ile doğrulanır; serbest metin ≤ 500 karakter; bilinmeyen alan reddedilir |
| Zaman aşımı | Sunucu toplam 10 sn'de cevap verir; LLM yetişmezse kurallı yedek (`"source": "rules"`) |
| Para | `price` sayı (TL, 2 ondalık), `currency` ISO kodu (`"TRY"`). Biçimleme (`24.999 TL`) mobilde yapılır |
| Zaman | ISO 8601, saat dilimli (`2026-12-15T13:00:00+03:00`) |
| Veri dürüstlüğü | Her fiyatta `source`, `checked_at`, `is_stale`, `is_demo` taşınır; bilinmeyen değer `null` (uydurma yok) |

### Hata biçimi (tüm uç noktalar)
```json
{
  "error": {
    "code": "METIN_COK_UZUN",
    "message": "Mesajın en fazla 500 karakter olabilir. Biraz kısaltıp tekrar dene."
  }
}
```

| HTTP | `code` | Ne zaman |
|---|---|---|
| 400 | `GECERSIZ_ISTEK` | JSON bozuk / alan türü yanlış |
| 401 | `OTURUM_GECERSIZ` | JWT var ama geçersiz/süresi dolmuş |
| 404 | `URUN_BULUNAMADI` | Verilen `product_id` yok |
| 422 | `METIN_COK_UZUN`, `FARKLI_KATEGORI`, `URUN_SAYISI_HATALI` | Kurala aykırı girdi |
| 429 | `COK_FAZLA_ISTEK` | Hız sınırı aşıldı |
| 503 | `SERVIS_MESGUL` | Veritabanına ulaşılamıyor (LLM hatası 503 değildir; yedek sonuç döner) |

`message` her zaman kullanıcıya gösterilebilecek Türkçe cümledir (ne oldu + ne yapmalı).

## 2. `POST /v1/analyze` – istek analizi (FR-01…05)

İsteği yapılandırır; ürün önermez. Asistan ekranında "anladığım" etiketlerini göstermek için kullanılır.

**İstek**
```json
{
  "text": "Öğrenciyim, ders ve yazılım için 25 bine kadar laptop arıyorum, oyun oynamıyorum",
  "context": null
}
```
- `text`: zorunlu, 1–500 karakter.
- `context`: isteğe bağlı; bir önceki cevabın `parsed` nesnesi. "Daha ucuz olsun" gibi devam mesajlarında mobil bunu gönderir (sunucu durum tutmaz).

**Cevap `200`**
```json
{
  "parsed": {
    "category": "laptop",
    "budget_min": null,
    "budget_max": 25000,
    "currency": "TRY",
    "purposes": ["ders", "yazılım"],
    "must_have": [],
    "exclude": ["oyun"],
    "reference_product": null
  },
  "chips": [
    { "field": "category",   "label": "Laptop" },
    { "field": "budget_max", "label": "≤ 25.000 TL" },
    { "field": "purposes",   "label": "ders, yazılım" },
    { "field": "exclude",    "label": "oyun yok" }
  ],
  "clarification": null,
  "feature_weights": { "cpu": 0.217, "ram": 0.217, "gpu": 0.0, "storage": 0.13, "battery": 0.163, "weight": 0.163, "screen": 0.109 },
  "source": "llm",
  "cache_hit": false
}
```
- `feature_weights` (Faz 6'da eklendi, uyumlu ek alan): amaçlardan türetilen özellik ağırlıkları, toplam 1; "oyun yok" → `gpu: 0`. Kategori bilinmiyorsa `{}`. Anahtarlar geçicidir, Faz 7'de kategorilerin `spec_schema` alanıyla birleştirilir. 
- `reply` (Faz 6'da eklendi, uyumlu ek alan): mesajda hiç ürün ölçütü yoksa (selam, "naber", teşekkür, "ne yapabilirsin", konu dışı) **sabit** kısa cevap; aksi hâlde `null`. LLM üretmez. Teşekkür/vedada `clarification` gelmez.
- `clarification` sırası: önce `category`, sonra `purposes`, sonra `budget_max`; referans ürün varsa sorulmaz.

**Belirsiz istek örneği** – `text: "iyi bir kulaklık"` → `200`
```json
{
  "parsed": { "category": "kulaklik", "budget_min": null, "budget_max": null, "currency": "TRY",
              "purposes": [], "must_have": [], "exclude": [], "reference_product": null },
  "chips": [ { "field": "category", "label": "Kulaklık" } ],
  "clarification": {
    "field": "purposes",
    "question": "Kulaklığı en çok nerede kullanacaksın?",
    "options": ["Spor", "Oyun", "Günlük", "Toplantı"]
  },
  "source": "llm",
  "cache_hit": false
}
```
- Aynı anda en fazla **bir** `clarification` döner (H4).
- `reference_product` tanınırsa: `{ "product_id": "uuid", "label": "Apple iPhone 15 128 GB" }`; katalogda yoksa `null` (uydurma yok).

## 3. `POST /v1/recommend` – öneri (FR-06…10, H1/H2/H9)

**İstek** (iki biçimden biri)
```json
{ "text": "iPhone 15 almak istiyorum ama daha uygun bir şey olur mu?", "context": null, "limit": 5 }
```
```json
{ "parsed": { "category": "telefon", "budget_max": 20000, "purposes": ["ders", "günlük"],
              "must_have": [], "exclude": [], "reference_product": null, "budget_min": null, "currency": "TRY" },
  "limit": 5 }
```
- `text` **veya** `parsed` zorunlu (ikisi birden değil). Kullanıcı etiketleri düzenleyince (H3) mobil `parsed` gönderir → LLM analiz adımı atlanır, daha hızlı.
- `limit`: 1–5, varsayılan 5.

**Cevap `200`**
```json
{
  "parsed": { "category": "telefon", "budget_min": null, "budget_max": null, "currency": "TRY",
              "purposes": [], "must_have": [], "exclude": [],
              "reference_product": { "product_id": "7c1e…", "label": "Apple iPhone 15 128 GB" } },
  "chips": [ { "field": "reference_product", "label": "iPhone 15'e benzer" },
             { "field": "budget_max", "label": "Daha uygun" } ],
  "clarification": null,
  "reference": {
    "product_id": "7c1e…",
    "best_offer": { "price": 52999.00, "currency": "TRY" }
  },
  "recommendations": [
    {
      "rank": 1,
      "product": {
        "id": "a41b…", "category_id": "telefon", "brand": "Xiaomi",
        "model_name": "Poco X6 Pro", "variant": "12 GB / 512 GB",
        "image_url": "https://…/poco-x6-pro.webp", "is_demo": true
      },
      "best_offer": {
        "store_name": "Demo Mağaza A", "price": 18999.00, "currency": "TRY",
        "url": "https://demo.altivia.local/urun/123",
        "checked_at": "2026-12-15T10:00:00+03:00", "is_stale": false,
        "source": "demo-seed", "is_demo": true
      },
      "scores": { "fp": 86, "fp_partial": false, "similarity": 0.81 },
      "savings": { "amount": 34000.00, "currency": "TRY", "vs_product_id": "7c1e…" },
      "reason": {
        "summary": "iPhone 15'e göre çok daha uygun; işlemci ve depolamada güçlü.",
        "highlights": ["512 GB depolama", "Güçlü işlemci", "Hızlı şarj"],
        "weaknesses": ["Kamera bir tık zayıf"],
        "budget_fit": null
      }
    }
  ],
  "source": "llm",
  "fallback_used": false,
  "generated_at": "2026-12-15T13:00:04+03:00"
}
```
> Yukarıdaki fiyatlar **örnek/demo** değerlerdir.

Alan kuralları:
- `scores.fp`: 0–100, **formülle** hesaplanır (Faz 7). `fp_partial: true` → bazı özellikler eksik, puan "kısmi veri".
- `scores.similarity`: 0–1; yalnızca `reference_product` varsa, yoksa `null`.
- `savings`: yalnızca referans ürün varsa, `reference.best_offer.price − best_offer.price`; yoksa `null`.
- `reason.budget_fit`: bütçe varsa `{ "remaining": 1001.00 }` (bütçeden kalan), yoksa `null`.
- `reason` içindeki her ürün adı/fiyat/özellik veritabanı kaydıyla doğrulanır; doğrulanamayan öneri listeden çıkarılır (sayı 5'ten az olabilir).
- `recommendations` boşsa (`[]`): mobil "Bu bütçede ürün bulamadım" boş durumunu ve bütçeyi artırma önerisini gösterir.
- `fallback_used: true` → LLM yetişmedi; gerekçeler şablonla yazıldı. Mobil küçük bir not gösterir: "Hızlı sonuç gösteriliyor".

**Faz 7 eklemeleri (geriye uyumlu, 18 Aralık 2026):**
- `recommendations[].is_best`: yalnızca 1. sırada `true` ("En mantıklı seçim" vurgusu).
- `scores.suitability` (0–100 veya `null`) ve `scores.efficiency` (0–100): F/P'nin iki bileşeni (formül: `07-oneri-puani.md`).
- `reason.missing`: puanı "kısmi veri" yapan, katalogda bilgisi olmayan özellik adları (ör. `["Pil"]`).
- `reply`: `/analyze` ile aynı; selam/teşekkür gibi mesajlarda hazır cevap, `recommendations: []`.
- `cheapest_in_category`: `recommendations` boşsa ve bütçe varsa kategorideki en düşük fiyat (`{price, currency}`), yoksa `null`.
- `text` ile gelen istekte netleştirme sorusu (`clarification`) varsa önce o sorulur, `recommendations: []` döner.
  `parsed` ile gelen istekte (kullanıcı ölçütleri düzeltti) yalnızca kategori eksikse soru döner.
- Referans ürün varsa yalnızca **aynı kategoride ve ondan ucuz**, benzerliği ≥ 0,45 olan ürünler önerilir.
- Veritabanına ulaşılamazsa `503 SERVIS_MESGUL` (uydurma sonuç dönmez).

## 4. `POST /v1/compare` – ürün karşılaştırma (FR-16, H7)

**İstek**
```json
{ "product_ids": ["a41b…", "b72c…", "c93d…"] }
```
- 2–3 farklı ürün; hepsi aynı kategoride olmalı, değilse `422 FARKLI_KATEGORI`.

**Cevap `200`**
```json
{
  "category_id": "laptop",
  "products": [
    { "id": "a41b…", "label": "Acer Aspire Lite 15", "is_demo": true,
      "best_offer": { "price": 17499.00, "currency": "TRY", "store_name": "Demo Mağaza B",
                      "checked_at": "2026-12-14T22:00:00+03:00", "is_stale": false, "is_demo": true } },
    { "id": "b72c…", "label": "Lenovo IdeaPad Slim 3", "is_demo": true, "best_offer": { "…": "…" } }
  ],
  "rows": [
    { "key": "price",      "label": "En düşük fiyat", "unit": "TL", "better": "lower",
      "values": [17499.00, 21999.00], "best_index": 0 },
    { "key": "ram_gb",     "label": "RAM",            "unit": "GB", "better": "higher",
      "values": [16, 16], "best_index": null },
    { "key": "battery_wh", "label": "Batarya",        "unit": "Wh", "better": "higher",
      "values": [null, 47], "best_index": 1 },
    { "key": "fp",         "label": "F/P puanı",      "unit": null, "better": "higher",
      "values": [84, 79], "best_index": 0 }
  ],
  "pros_cons": [
    { "product_id": "a41b…", "pros": ["Daha uygun fiyat"], "cons": ["Batarya bilgisi yok"] },
    { "product_id": "b72c…", "pros": ["Daha uzun pil ömrü"], "cons": ["4.500 TL daha pahalı"] }
  ]
}
```
- `values` içinde `null` → mobil "Bilgi yok" yazar.
- `best_index: null` → eşitlik veya karşılaştırılamaz; vurgu yapılmaz.
- Artılar/eksiler **kurallarla** üretilir (LLM yok): hızlı ve uydurma riski yok.

## 5. `DELETE /v1/account` – hesap silme (FR-20, H16)

- **JWT zorunlu.** İstek gövdesi yok.
- Sunucu, JWT'deki kullanıcıyı service key ile Supabase Auth'tan siler; `on delete cascade` ile tüm kayıtlar silinir.
- Cevap: `204 No Content`. Mobil oturumu kapatır ve "Hesabın ve tüm verilerin silindi." mesajını gösterir.

## 6. `GET /v1/health`

Cevap `200`: `{ "status": "ok", "version": "0.1.0" }` – barındırma kontrolü ve soğuk başlatma ölçümü için (kimlik gerekmez, hız sınırı yok).

## 7. Mobilin doğrudan Supabase'den yaptığı işler (API'de yok)

Hatırlatma (`03-mimari.md`): ürün arama (`search_products` RPC), ürün detayı ve satıcı fiyatları (`current_offers`), favoriler, profil, fiyat alarmı kaydı. Bunların biçimi Faz 4–5'te migration ve TypeScript tipleriyle belirlenir.

## 8. Sürümleme
- Yol `/v1` ile başlar. Geriye uyumsuz değişiklik `/v2` gerektirir; alan **eklemek** uyumludur.
- Pydantic şemalarından üretilen OpenAPI belgesi (`/docs`) Faz 6'da bu sözleşmeyle karşılaştırılır.
