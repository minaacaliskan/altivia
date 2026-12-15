# ALTIVIA – Veri Modeli Taslağı (Faz 1 · Adım 4)

**Durum:** 🟡 Onay bekliyor · **İlgili TODO:** `docs/roadmap/faz-1.md` → "Veri modeli taslağı" + "`offers` zorunlu alanları"
**Girdi:** `02-gereksinimler.md`, `03-mimari.md` (onaylı) · **Uygulama:** Faz 4 (`supabase/migrations/`)

Faz 1'de istenen 7 tabloya, Faz 4 dosyasında da geçen **`categories`** tablosu eklendi (toplam 8). Kategoriyi ayrı tabloda tutmak, F/P puanında hangi özelliklerin kullanılacağını kategori başına tanımlamayı sağlar.

## 1. İlişki şeması

```mermaid
erDiagram
    categories ||--o{ products : "içerir"
    products   ||--o{ offers : "fiyat kayıtları"
    stores     ||--o{ offers : "satar"
    profiles   ||--o{ favorites : ""
    profiles   ||--o{ price_alerts : ""
    profiles   ||--o{ searches : ""
    products   ||--o{ favorites : ""
    products   ||--o{ price_alerts : ""

    categories {
        text id PK "telefon, laptop..."
        text name "Telefon"
        jsonb spec_schema "F/P özellikleri + ağırlıklar"
    }
    products {
        uuid id PK
        text category_id FK
        text brand
        text model_name "Redmi Note 13 Pro"
        text model_code "model grubu"
        text variant "8 GB / 256 GB · Siyah"
        text gtin "EAN, varsa"
        jsonb specs
        text image_url
        vector_384 embedding
        boolean is_demo
    }
    stores {
        uuid id PK
        text name
        text domain "izinli alan adı"
        text source_type "api, affiliate, feed, demo"
        boolean is_active
    }
    offers {
        uuid id PK
        uuid product_id FK
        uuid store_id FK
        numeric price
        char3 currency "TRY"
        text url
        timestamptz checked_at
        text source
        boolean is_demo
        boolean in_stock
    }
    profiles {
        uuid id PK "= auth.users.id"
        numeric default_budget
        text_array interest_categories
        text theme "system, light, dark"
        text expo_push_token
    }
    favorites {
        uuid id PK
        uuid user_id FK
        uuid product_id FK
        timestamptz created_at
    }
    price_alerts {
        uuid id PK
        uuid user_id FK
        uuid product_id FK
        numeric target_price
        boolean is_active
        timestamptz last_notified_at
    }
    searches {
        uuid id PK
        uuid user_id FK
        text query_text "≤ 500"
        jsonb parsed "kategori, bütçe, amaçlar"
        timestamptz created_at
    }
```

## 2. Tablolar

Her tabloda ayrıca `created_at timestamptz default now()` vardır (tabloda tekrar yazılmadı).

### 2.1 `categories` – katalog
| Sütun | Tür | Kural |
|---|---|---|
| `id` | `text` PK | `telefon`, `laptop`, `tablet`, `kulaklik` |
| `name` | `text` not null | Ekranda görünen ad |
| `spec_schema` | `jsonb` not null | F/P'de kullanılacak özellikler, birimleri, ağırlıkları (Faz 7'de doldurulur) |

### 2.2 `products` – katalog
| Sütun | Tür | Kural |
|---|---|---|
| `id` | `uuid` PK | `gen_random_uuid()` |
| `category_id` | `text` FK → `categories` | not null |
| `brand` | `text` | not null |
| `model_name` | `text` | not null, ör. "Redmi Note 13 Pro" |
| `model_code` | `text` | Aynı modelin varyantlarını gruplar |
| `variant` | `text` | ör. "8 GB / 256 GB · Siyah"; yoksa null |
| `gtin` | `text` unique | EAN/GTIN varsa; satıcı eşleştirmede birinci öncelik |
| `specs` | `jsonb` not null default `'{}'` | ör. `{"ram_gb":8,"storage_gb":256,"battery_mah":5100}`; **bilinmeyen özellik yazılmaz** (uydurma yok) |
| `image_url` | `text` | |
| `embedding` | `vector(384)` | `multilingual-e5-small`; Faz 7'de doldurulur |
| `search_text` | `tsvector` (generated) | `brand + model_name + variant`, `simple` sözlüğüyle |
| `is_demo` | `boolean` not null default `false` | |
| `updated_at` | `timestamptz` | |

**Karar:** Bir `products` satırı = **bir varyant**. Böylece fiyat karşılaştırması kendiliğinden aynı model + aynı varyant üzerinden yapılır (FR-14).

### 2.3 `stores` – katalog
| Sütun | Tür | Kural |
|---|---|---|
| `id` | `uuid` PK | |
| `name` | `text` not null | "Örnek Mağaza" |
| `domain` | `text` not null unique | "Satıcıya git" yalnızca bu alan adını açar (FR-15) |
| `source_type` | `text` not null | `check in ('api','affiliate','feed','demo')` |
| `logo_url` | `text` | |
| `is_active` | `boolean` not null default `true` | Kaynak izni biterse `false` |

### 2.4 `offers` – fiyat kayıtları (katalog)
| Sütun | Tür | Kural |
|---|---|---|
| `id` | `uuid` PK | |
| `product_id` | `uuid` FK → `products` | **zorunlu**, `on delete cascade` |
| `store_id` | `uuid` FK → `stores` | **zorunlu** (satıcı) |
| `price` | `numeric(12,2)` | **zorunlu**, `check (price > 0)` |
| `currency` | `char(3)` | **zorunlu**, default `'TRY'` |
| `url` | `text` | **zorunlu** (ürün linki), alan adı `stores.domain` ile eşleşmeli |
| `checked_at` | `timestamptz` | **zorunlu**: fiyatın kaynakta görüldüğü an |
| `source` | `text` | **zorunlu**: ör. `demo-seed`, `ornek-affiliate-feed` |
| `is_demo` | `boolean` | **zorunlu**, default `false` |
| `in_stock` | `boolean` | Bilinmiyorsa null ("Bilgi yok") |

**Karar:** `offers` **ekleme-yalnızca** (append-only) bir fiyat geçmişidir: her kontrol yeni satır ekler, eski satır silinmez. Böylece fiyat geçmişi grafiği (FR-31) ve "fiyat düştü ↓" bilgisi ek tablo olmadan çıkar.
- Güncel fiyat için view: **`current_offers`** → her (`product_id`, `store_id`) için en son `checked_at` (`distinct on`).
- `checked_at` 7 günden eskiyse arayüz "güncel olmayabilir" uyarısı gösterir (FR-13); bunu view içinde `is_stale` sütunu hesaplar.

### 2.5 `profiles` – kullanıcıya ait
| Sütun | Tür | Kural |
|---|---|---|
| `id` | `uuid` PK, FK → `auth.users(id)` | `on delete cascade` |
| `default_budget` | `numeric(12,2)` | İsteğe bağlı; asistan bütçe sormadan önce önerir |
| `interest_categories` | `text[]` | İsteğe bağlı |
| `theme` | `text` default `'system'` | `check in ('system','light','dark')` |
| `expo_push_token` | `text` | Sadece alarm kurulunca (olursa iyi) |

E-posta `auth.users` içindedir, `profiles`'a kopyalanmaz. Kayıt olunca `profiles` satırı bir tetikleyiciyle (trigger) otomatik oluşur.

### 2.6 `favorites` – kullanıcıya ait
`id`, `user_id` (FK → `auth.users`, cascade), `product_id` (FK → `products`, cascade) · `unique (user_id, product_id)`

### 2.7 `price_alerts` – kullanıcıya ait (olursa iyi)
`id`, `user_id`, `product_id`, `target_price numeric(12,2) check (> 0)`, `is_active boolean default true`, `last_notified_at timestamptz` (günde en fazla 1 bildirim için) · `unique (user_id, product_id)`

### 2.8 `searches` – kullanıcıya ait
`id`, `user_id`, `query_text text check (char_length ≤ 500)`, `parsed jsonb` (LLM'in çıkardığı kategori/bütçe/amaçlar).
Sadece girişli kullanıcının araması kaydedilir. **90 günden eski kayıtlar otomatik silinir** (KVKK: gereğinden uzun saklama yok).

## 3. Güvenlik (RLS)

| Tablo | `select` | `insert / update / delete` |
|---|---|---|
| `categories`, `products`, `stores`, `offers` | `anon` + `authenticated`: herkes | Politika yok → yalnızca service key (sunucu) |
| `profiles` | `auth.uid() = id` | `auth.uid() = id` (insert tetikleyiciyle) |
| `favorites`, `price_alerts`, `searches` | `auth.uid() = user_id` | `with check (auth.uid() = user_id)` |

- **Hesap silme (FR-20):** Tüm kullanıcı tabloları `auth.users`'a `on delete cascade` ile bağlı. `DELETE /account` Auth kullanıcısını silince her şey birlikte silinir.
- `stores` tablosunda `is_active = false` olan mağazaların fiyatları `current_offers` view'ında gösterilmez.

## 4. İndeksler ve RPC (performans)

| İndeks / nesne | Neden |
|---|---|
| `products (category_id)` | Kategori filtresi |
| `products using gin (search_text)` | Metin araması < 1 sn |
| `products using hnsw (embedding vector_cosine_ops)` | Benzer ürün (Faz 7) |
| `offers (product_id, store_id, checked_at desc)` | Güncel fiyat ve fiyat geçmişi |
| `favorites (user_id)`, `price_alerts (is_active)`, `searches (user_id, created_at desc)` | Kullanıcı listeleri, alarm kontrolü |
| RPC **`search_products(q, category, min_price, max_price, brand, sort, page)`** | Ürün + en düşük güncel fiyat + satıcı + `checked_at` + `is_demo` **tek sorguda** (N+1 yok), 20'şer sayfa |

## 5. Örnek kayıt (demo)

```json
{
  "product": { "category_id": "telefon", "brand": "Xiaomi", "model_name": "Redmi Note 13 Pro",
               "variant": "8 GB / 256 GB", "specs": { "ram_gb": 8, "storage_gb": 256, "battery_mah": 5100 },
               "is_demo": true },
  "offer":   { "store": "Demo Mağaza A", "price": 15999.00, "currency": "TRY",
               "url": "https://demo.altivia.local/urun/123", "checked_at": "2026-12-15T10:00:00+03:00",
               "source": "demo-seed", "is_demo": true }
}
```
> Demo fiyatlar gerçek mağaza fiyatı değildir; `is_demo = true` olduğu için arayüzde "Demo veri" rozetiyle görünür.

## Onay için açık kararlar
1. **8. tablo `categories`:** Faz 4 dosyasında zaten geçiyor; F/P ağırlıklarını kategori başına tutmak için ekledim. Uygun mu?
2. **Bir ürün satırı = bir varyant:** Aynı modelin 128 GB ve 256 GB'ı ayrı satır, `model_code` ile gruplanır. Uygun mu?
3. **`offers` fiyat geçmişi olarak (silinmez, eklenir):** Güncel fiyat `current_offers` view'ından okunur. Uygun mu?
4. **Profilde ad tutulmaz:** Faz 4 dosyasında "Profil: ad" yazıyor, ama KVKK kararımız "yalnızca e-posta". Adı kaldırıp `faz-4.md`'yi buna göre düzeltmeyi öneriyorum. Uygun mu?
5. **Arama geçmişi 90 gün sonra silinir.** Uygun mu?
