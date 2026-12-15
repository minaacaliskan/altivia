# ALTIVIA – Teknik Mimari (Faz 1 · Adım 3)

**Durum:** 🟡 Onay bekliyor · **İlgili TODO:** `docs/roadmap/faz-1.md` → "Mimari şemayı çiz"
**Girdi:** `02-gereksinimler.md` (onaylı) · `docs/TEKNOLOJILER.md`

## 1. Genel şema

```mermaid
flowchart LR
    subgraph Telefon["📱 Mobil uygulama (Expo SDK 58 · React Native 0.88 · TypeScript)"]
        UI["Ekranlar<br/>(Expo Router)"]
        SS["expo-secure-store<br/>oturum belirteci"]
    end

    subgraph Supabase["☁️ Supabase"]
        AUTH["Auth<br/>e-posta + şifre"]
        DB[("PostgreSQL 17<br/>+ pgvector 0.8<br/>RLS açık")]
        RPC["RPC / view<br/>search_products"]
    end

    subgraph API["🐍 Analiz servisi (Python 3.14 · FastAPI 0.168)"]
        EP["/analyze · /recommend · /compare"]
        RULE["Kurallı puanlama<br/>F/P + benzerlik"]
        CACHE["Önbellek<br/>10 dk"]
        JOBS["Arka plan işleri<br/>fiyat güncelleme · embedding"]
        SRC["Kaynak adaptörleri<br/>api/sources/"]
    end

    LLM["🤖 Claude API<br/>claude-sonnet-5-5"]
    EXT["🏪 İzinli veri kaynakları<br/>resmî API · satış ortaklığı · veri akışı"]

    UI -- "giriş / kayıt" --> AUTH
    AUTH -- "JWT" --> SS
    UI -- "arama, ürün, favori<br/>(anon key + JWT)" --> RPC
    RPC --> DB
    UI -- "HTTPS + JWT<br/>(girişsizse JWT yok)" --> EP
    EP --> CACHE
    EP --> RULE
    EP -- "service key<br/>(sadece sunucuda)" --> DB
    EP -- "istek metni + kısa ürün listesi<br/>(kişisel veri yok)" --> LLM
    JOBS --> SRC
    SRC -- "API anahtarları<br/>(sadece sunucuda)" --> EXT
    JOBS -- "offers, embedding yazar" --> DB
```

**Kısa açıklama:**
- **Mobil → Supabase (doğrudan):** Giriş, ürün arama, ürün detayı, satıcı fiyatları, favoriler. Basit okuma/yazma işleri ara sunucuya uğramaz, böylece arama < 1 sn hedefi kolaylaşır.
- **Mobil → FastAPI:** Sadece yapay zekâ ve puanlama gerektiren işler (`/analyze`, `/recommend`, `/compare`).
- **FastAPI → LLM:** İsteği yapılandırmak ve gerekçe metnini yazmak için. Puanı LLM değil, formül hesaplar.
- **Arka plan işleri → veri kaynakları:** Fiyatlar ve embedding'ler kullanıcı beklerken değil, zamanlanmış olarak güncellenir.

## 2. Anahtarlar ve gizli bilgiler nerede durur? (4 ilke · Güvenlik)

| Bilgi | Nerede | Nasıl saklanır | Mobilde var mı? |
|---|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Mobil | `mobile/.env` → uygulama paketi | ✅ (gizli değil) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Mobil | `mobile/.env` → uygulama paketi | ✅ (gizli değil, RLS korur) |
| `EXPO_PUBLIC_API_URL` | Mobil | `mobile/.env` | ✅ (gizli değil) |
| Kullanıcı oturum belirteci (JWT) | Telefon | `expo-secure-store` (şifreli) | ✅ kullanıcıya özel |
| `ANTHROPIC_API_KEY` (LLM) | Sunucu | `api/.env` / barındırma ortam değişkeni | ❌ asla |
| `SUPABASE_SERVICE_ROLE_KEY` | Sunucu | `api/.env` / barındırma ortam değişkeni | ❌ asla |
| Veri kaynağı anahtarları | Sunucu | `api/.env` / barındırma ortam değişkeni | ❌ asla |
| `SUPABASE_JWT` doğrulama bilgisi | Sunucu | Supabase JWKS adresinden okunur | ❌ |

- `.env*` dosyaları `.gitignore`'da; repoda sadece `mobile/.env.example` ve `api/.env.example`.
- `EXPO_PUBLIC_` ile başlayan her şey uygulamaya gömülür, bu yüzden bu önekle gizli bilgi tanımlanmaz.

## 3. Yetki modeli

| Tablo / uç nokta | Okuma | Yazma |
|---|---|---|
| `products`, `stores`, `offers` (katalog) | Herkes (anon dâhil) | Sadece sunucu (service key) |
| `profiles`, `favorites`, `price_alerts`, `searches` | Sadece sahibi (RLS: `auth.uid() = user_id`) | Sadece sahibi |
| `/analyze`, `/recommend`, `/compare` | Girişli: JWT doğrulanır, kullanıcı başına 10/dk · Girişsiz: IP başına 10/dk | – |

Kullanıcı kimliği her zaman **JWT'den** alınır, istek gövdesinden değil.

## 4. Ana akış: asistandan öneri alma (`/recommend`)

```mermaid
sequenceDiagram
    autonumber
    actor K as Kullanıcı
    participant M as Mobil
    participant A as FastAPI
    participant C as Önbellek
    participant L as Claude API
    participant D as Supabase DB

    K->>M: "20.000 TL altı ders için telefon"
    M->>A: POST /recommend (metin ≤ 500, JWT varsa)
    A->>A: JWT doğrula · hız sınırı · Pydantic
    A->>C: Bu istek 10 dk içinde soruldu mu?
    alt Önbellekte var
        C-->>A: Hazır sonuç
    else Yok
        A->>L: Sistem talimatı + kullanıcı metni (ayrı alanda)
        L-->>A: JSON: kategori, bütçe, amaçlar
        A->>A: JSON şemayla doğrula (geçersizse kurallı yedek)
        A->>D: Bütçe + kategoriye uyan adaylar (gereken sütunlar)
        D-->>A: Ürünler + en düşük fiyatlar
        A->>A: F/P puanı + benzerlik (formül), ilk 5
        A->>L: 5 ürünün kısa bilgisi → "Neden bu ürün?" metni
        L-->>A: Gerekçe JSON
        A->>A: Gerekçedeki ürün/fiyat DB ile eşleşiyor mu? Eşleşmeyen atılır
        A->>C: Sonucu sakla
    end
    A-->>M: Anlaşılan etiketler + 5 öneri + gerekçe
    M-->>K: Öneri kartları (< 6 sn)
```

- **Zaman aşımı:** LLM çağrısı toplam 10 sn'yi geçerse kurallı yedek analiz (prototipteki anahtar kelime motorunun Python hâli) ve şablon gerekçe döner (FR-10).
- **İki LLM çağrısı:** 1) isteği anlamak, 2) gerekçe yazmak. Süre sorun olursa Faz 7'de tek çağrıya indirilebilir; ölçerek karar verilir.

## 5. Diğer akışlar (özet)

| Akış | Yol | Not |
|---|---|---|
| Ürün arama (FR-11) | Mobil → Supabase RPC `search_products` | Tam metin arama, 20'şer sayfa, ürün + en düşük fiyat tek sorguda |
| Ürün detayı + satıcı fiyatları (FR-12/13) | Mobil → Supabase | `offers` içinden `source`, `checked_at`, `is_demo` ile |
| Karşılaştırma (FR-16) | Mobil → FastAPI `/compare` | En iyi değer işaretleme + artılar/eksiler |
| Favori (FR-19) | Mobil → Supabase `favorites` | RLS |
| Hesap silme (FR-20) | Mobil → FastAPI `/account` (DELETE) | Auth kullanıcısını silmek service key ister, bu yüzden sunucuda |
| Fiyat güncelleme (Faz 8) | Zamanlanmış iş → adaptörler → `offers` | Ör. 6 saatte bir; hata olursa eski fiyat silinmez |
| Embedding üretimi (Faz 7) | Arka plan işi → `multilingual-e5-small` → `products.embedding` | Yeni ürün eklenince |
| Fiyat alarmı (olursa iyi) | Zamanlanmış iş → Expo Push | Günde en fazla 1 bildirim |

## 6. Performans önlemleri (mimari düzeyde)
- Arama ve listeleme ara sunucuya uğramaz (Supabase doğrudan).
- LLM'e yalnızca ilk 5 ürünün kısa alanları gider (kısa bağlam).
- Aynı istek 10 dk önbellekte; ikinci LLM çağrısı yok.
- Fiyat ve embedding güncellemesi arka planda.
- Tüm dış çağrılarda zaman aşımı: LLM 10 sn, veri kaynakları 15 sn.

## 7. Klasör eşleşmesi
```
mobile/     → Telefon kutusu (ekranlar, theme.ts, supabase istemcisi)
api/        → Analiz servisi (uç noktalar, puanlama, sources/, jobs/)
supabase/   → Tablolar, RLS politikaları, RPC'ler (migration dosyaları)
```

## Onay için açık kararlar
1. **Arama doğrudan Supabase'den:** Arama, detay ve favoriler FastAPI'ye uğramadan Supabase'den gelsin. Bu hızlı ve basit; FastAPI sadece yapay zekâ işleri için. Uygun mu?
2. **Hesap silme FastAPI'de:** Auth kullanıcısını silmek service key gerektirdiği için `/account` uç noktası eklendi (Faz 4). API sözleşmesine de eklenecek. Uygun mu?
3. **Önbellek ve hız sınırı yeni kütüphanesiz:** İlk aşamada sunucu belleğinde basit bir sözlükle (10 dk süreli) yazılır; Redis gibi ek servis yok. Tek sunucu için yeterli. Uygun mu?
4. **Barındırma ve zamanlanmış işler sonraya:** FastAPI'nin nerede çalışacağı (ör. Render/Railway/Fly.io) ve arka plan işlerinin nasıl tetikleneceği (Supabase `pg_cron` ya da GitHub Actions) `TEKNOLOJILER.md`'de yok. Bunları Faz 6 başında, ücretsiz planların uyku/soğuk başlatma süreleri ölçülerek seçmeyi öneriyorum. Uygun mu?
