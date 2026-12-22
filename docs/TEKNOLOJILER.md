# ALTIVIA – Kullanılacak Teknolojiler ve Sürümleri

Teknolojiler proje önerisindeki **"9. Planlanan Teknik Altyapı"** bölümüne göre seçilmiş ve
**13 Aralık 2026 itibarıyla güncel kararlı sürümlere** sabitlenmiştir. Proje boyunca bu sürümlerle
çalışılır; yükseltme yalnızca bir fazın başında, bilinçli olarak yapılır.

## 1. Mobil uygulama (Android + iOS)

| Teknoloji | Sürüm | Kullanım amacı |
|---|---|---|
| Expo SDK | **58** | Android ve iOS için tek kod tabanı, kolay kurulum, Expo Go ile telefonda test |
| React Native | **0.88** (Expo SDK 58 ile gelir) | Mobil arayüz |
| TypeScript | **6.0** | Tip güvenli kod, hataları erken yakalama |
| Expo Router | SDK 58 ile uyumlu sürüm | Ekranlar arası gezinme (dosya tabanlı) |
| @supabase/supabase-js | **2.x** | Mobilde giriş, favoriler, alarmlar |
| expo-secure-store | SDK 58 sürümü | Oturum belirtecini şifreli saklama |
| @react-native-community/netinfo | 12.0.1 (SDK 58 ile gelen sürüm; Expo Go'da hazır) | Çevrimdışı algılama: üstte "Çevrimdışısın" şeridi, istek öncesi kontrol (19 Aralık 2026, kullanıcı onayıyla) |
| expo-image | SDK 58 sürümü | Önbellekli, hızlı ürün görselleri |
| expo-web-browser | ~58.1.0 | Satıcı sayfasını uygulama içi tarayıcıda açar (Faz 5) |
| expo-notifications | SDK 58 sürümü | Fiyat alarmı bildirimleri (Expo Push Service) |
| react-native-reanimated | SDK 58 ile uyumlu sürüm | Akıcı animasyonlar |
| EAS Build | güncel CLI | Android APK / iOS derlemesi |

> "SDK 58 sürümü" yazan paketler `npx expo install <paket>` komutuyla kurulur; Expo, SDK 58 ile
> uyumlu tam sürümü kendisi seçer ve `package.json`'a yazar. Böylece sürüm uyumsuzluğu yaşanmaz.

## 2. Arka uç ve veritabanı

| Teknoloji | Sürüm | Kullanım amacı |
|---|---|---|
| Supabase | Bulut (ücretsiz plan) | Kullanıcı yönetimi (Auth), veritabanı, RLS |
| PostgreSQL | **17** (Supabase yönetimli) | Ürün, mağaza, fiyat, favori, alarm kayıtları |
| pgvector | **0.8.x** (Supabase'in sunduğu varsayılan sürüm) | Benzer ürünlerin anlamsal eşleştirilmesi |
| Supabase CLI | güncel | Tablo değişikliklerini (migration) dosya olarak yönetme |

## 3. Yapay zekâ ve ürün analiz servisi

| Teknoloji | Sürüm | Kullanım amacı |
|---|---|---|
| Python | **3.14** | Analiz servisinin dili |
| FastAPI | **0.168.0** | `/analyze`, `/recommend`, `/compare` uç noktaları |
| Pydantic | 2.x (FastAPI ile gelir) | Girdi/çıktı doğrulama, LLM JSON çıktısını kontrol |
| Uvicorn | `fastapi[standard]` ile gelen sürüm | Sunucuyu çalıştırma |
| Büyük dil modeli API'si | Anthropic Claude API – model `claude-sonnet-5-5`, ya da ücretsiz seçenek Google Gemini API – model `gemini-3.5-flash-lite` (22 Aralık 2026) | Doğal dil isteğini yapılandırma ve öneri açıklaması |
| fastembed 0.10.0 (ONNX) + model `intfloat/multilingual-e5-small` (384 boyut) | `api/requirements-jobs.txt` (yalnızca arka plan işi; API sunucusu kullanmaz). Faz 7'de sentence-transformers yerine seçildi: PyTorch gerektirmez, kurulum çok daha küçük (18 Aralık 2026, kullanıcı onayıyla) | Türkçe ürün metinlerinden vektör (embedding) üretimi → pgvector (`api/scripts/embed_products.py`) |
| pytest | güncel kararlı | Servis testleri |

**Neden LLM + kurallı puanlama birlikte?** Proje önerisi gereği puanlama "açıklanabilir ölçütlere dayanır;
tek başına yapay zekâ tarafından rastgele oluşturulmaz". LLM sadece isteği anlamak ve açıklamayı yazmak için
kullanılır; fiyat/performans puanı formülle hesaplanır.

## 4. Geliştirme araçları

| Araç | Sürüm | Görevi |
|---|---|---|
| Node.js | **24 LTS** (en az 24.3 – Expo SDK 58 şartı) | Expo ve npm komutları |
| npm | Node 24 ile gelen | Paket yönetimi |
| Visual Studio Code / Cursor | güncel kararlı | Kod editörü; Cursor `.cursor/rules` kurallarını okur |
| Git | 2.4x | Sürüm kontrolü |
| GitHub | – | Kod deposu, Issues ile görev takibi |
| Expo Go (telefon uygulaması) | SDK 58 destekli sürüm | Uygulamayı gerçek telefonda anında deneme |
| Android Studio Emulator / iOS Simulator | güncel | Bilgisayarda test |
| HTML prototip (`docs/prototip/index.html`) | tarayıcı | Ekran tasarımları (Faz 2); Figma yerine |
| Jest + `jest-expo` | SDK 58 ile uyumlu | Mobil birim testleri |

## 5. Konsept prototip (tamamlandı, referans)
Proje fikri ilk olarak tarayıcıda çalışan bir **HTML/CSS/JavaScript konsept prototipiyle** doğrulandı
(31 demo ürün, Türkçe istek analizi, benzer ürün ve F/P puanlama). Bu prototipteki
puanlama mantığı Faz 7'de Python servisine, arayüz fikirleri Faz 2–3'te mobil ekranlara taşınır.

## Sürüm sabitleme kuralı
- `package.json` ve `requirements.txt` içinde **tam sürüm** yazılır (`fastapi==0.168.0`), `latest` kullanılmaz.
- Expo paketleri yalnızca `npx expo install` ile eklenir.
- Sürüm değişikliği ayrı bir commit ile yapılır: `chore: expo sdk 58 -> 59`.
