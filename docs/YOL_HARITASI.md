# ALTIVIA – Yol Haritası (Roadmap)

> **Token dostu kullanım:** Bu dosya yalnızca özettir. Yapay zekâ asistanıyla çalışırken
> tüm yol haritasını değil, **sadece üzerinde çalışılan fazın dosyasını** (`roadmap/faz-N.md`)
> ve o fazın başında yazan kural dosyalarını bağlama ekleyin. Böylece bağlam şişmez,
> cevaplar daha isabetli ve daha ucuz olur.

## Proje özeti
ALTIVIA, kullanıcının doğal dilde yazdığı alışveriş talebini (ürün, bütçe, kullanım amacı) analiz eden;
aynı ürünün farklı satıcılardaki fiyatlarını karşılaştıran ve ihtiyacı karşılayan **daha uygun fiyatlı
alternatifleri gerekçeleriyle** öneren, Android ve iOS hedefli yapay zekâ destekli bir **mobil** alışveriş asistanıdır.

## Mimari (özet)
```
 Mobil uygulama (React Native + Expo, TypeScript)
        │  giriş/oturum, favoriler, fiyat alarmları ──────────► Supabase (Auth + PostgreSQL + pgvector)
        │                                                          ▲
        └─ /analyze, /recommend, /compare ──► Analiz servisi (Python + FastAPI)
                                                 ├─ Büyük dil modeli API'si (istek analizi + açıklama)
                                                 ├─ Kurallı puanlama (fiyat/performans, açıklanabilir)
                                                 └─ Veri toplayıcılar (izinli kaynaklar) → fiyat kayıtları
```

## Fazlar (proje önerisi "11. Geliştirme Takvimi" ile aynı)

| Faz | Dosya | Konu | Durum |
|---|---|---|---|
| 1 | [faz-1.md](roadmap/faz-1.md) | Proje analizi, gereksinimler ve teknik mimari | ✅ Tamamlandı |
| 2 | [faz-2.md](roadmap/faz-2.md) | ALTIVIA marka kimliği ve mobil arayüz tasarımı | ✅ Tamamlandı |
| 3 | [faz-3.md](roadmap/faz-3.md) | Mobil uygulama ekranlarının geliştirilmesi | ✅ Tamamlandı |
| 4 | [faz-4.md](roadmap/faz-4.md) | Veritabanı ve kullanıcı işlemleri | ✅ Tamamlandı |
| 5 | [faz-5.md](roadmap/faz-5.md) | Ürün arama, listeleme ve karşılaştırma | ✅ Tamamlandı |
| 6 | [faz-6.md](roadmap/faz-6.md) | Yapay zekâ destekli ihtiyaç analizi | ✅ Tamamlandı |
| 7 | [faz-7.md](roadmap/faz-7.md) | Alternatif ürün ve fiyat/performans önerileri | ✅ Tamamlandı |
| 8 | [faz-8.md](roadmap/faz-8.md) | İzinli canlı ürün/fiyat veri kaynaklarının entegrasyonu | ✅ Tamamlandı |
| 9 | [faz-9.md](roadmap/faz-9.md) | Favoriler, fiyat takibi ve tasarruf raporu | ✅ Tamamlandı |
| 10 | [faz-10.md](roadmap/faz-10.md) | Test, hata düzeltme, raporlama ve sunum hazırlığı | ✅ Tamamlandı |

## Genel TODO özeti
- [x] **Faz 1** – Gereksinimler, kullanıcı senaryoları, mimari şema, veri modeli taslağı
- [x] **Faz 2** – Logo, renk/tipografi sistemi, 14 ekranlık tıklanabilir HTML prototip (`docs/prototip/`)
- [x] **Faz 3** – Expo projesi, gezinme (Expo Router), ekranların statik hâli
- [x] **Faz 4** – Supabase tabloları, RLS kuralları, kayıt/giriş, profil
- [x] **Faz 5** – Ürün arama, filtreleme, ürün detayı, satıcı fiyat listesi, karşılaştırma
- [x] **Faz 6** – Doğal dil isteğinden kategori/bütçe/amaç çıkarımı (LLM + doğrulama)
- [x] **Faz 7** – Açıklanabilir fiyat/performans puanı, pgvector ile benzer ürün, gerekçeli öneri
- [x] **Faz 8** – İzinli veri kaynakları, fiyat kaydı (kaynak + zaman), demo/canlı ayrımı
- [x] **Faz 9** – Favoriler, fiyat alarmı bildirimi, tasarruf raporu (gerçek push denemesi geliştirme derlemesinde)
- [x] **Faz 10** – Testler, hata düzeltme, teknik rapor, final sunumu (yedek demo videosu ve `v1.0.0` provadan sonra; APK ve 5 kişilik test yapılmadı)

## Öncelikli 4 ilke (tüm fazlarda geçerli)

Her görev bitirilmeden önce aşağıdaki 4 ilkeye göre kontrol edilir. Sıra aynı zamanda **önceliktir**:
iki ilke çatışırsa üstteki kazanır (örn. güvenlik > hız, hız > süs).
Ayrıntılı ve uygulanabilir kurallar `.cursor/rules/` içindedir.

### (i) Güvenlik
**Gizli bilgiler**
- LLM ve veri sağlayıcı API anahtarları **mobil uygulama koduna asla yazılmaz**; sadece FastAPI sunucusunda ortam değişkeni olarak tutulur.
- Mobilde yalnızca Supabase **anon (public) anahtarı** bulunur; `service_role` anahtarı yalnızca sunucuda.
- `.env` dosyaları `.gitignore`'da; repoya sadece `.env.example` girer. Sızan anahtar hemen iptal edilir.

**Kimlik ve yetki**
- Supabase Auth ile oturum; oturum belirteci (token) `expo-secure-store` ile cihazda şifreli saklanır.
- Tüm kullanıcıya ait tablolarda (favoriler, fiyat alarmları, aramalar) **Row Level Security (RLS)** açık: herkes yalnızca kendi kaydını görür.
- FastAPI uç noktaları Supabase JWT'sini doğrular; hız sınırı (rate limit) uygulanır.

**Girdi ve yapay zekâ**
- Kullanıcı mesajı en fazla 500 karakter; sunucuda tekrar doğrulanır (Pydantic şemaları).
- LLM çıktısı **güvenilmez veri** sayılır: JSON şemasıyla doğrulanır; katalogda olmayan ürün, uydurulmuş fiyat veya özellik kullanıcıya gösterilmez.
- Prompt enjeksiyonuna karşı: kullanıcı metni sistem talimatından ayrı alanda gönderilir; model veritabanına doğrudan erişmez.

**Veri dürüstlüğü ve yasal uyum**
- Ürün/fiyat verisi yalnızca **izin verilen yöntemlerle** (resmî API, satış ortaklığı, izinli veri akışı) alınır; kullanım şartlarını ihlal eden kazıma yapılmaz.
- Demo veri ile gerçek veri veritabanında `is_demo` alanıyla ayrılır ve arayüzde etiketlenir.
- KVKK'ya uygun: yalnızca gerekli kişisel veri (e-posta) tutulur; hesap silme seçeneği vardır.

### (ii) Performans ve Hız
- Uygulama açılışından ana ekranın kullanılabilir olmasına kadar **< 2 sn** (orta seviye Android cihaz).
- Ürün araması **< 1 sn**; yapay zekâ önerisi **< 6 sn** (beklerken iskelet/yükleniyor animasyonu), 10 sn'de zaman aşımı ve kurallı yedek sonuç.
- Listeler `FlatList` (veya FlashList) ile sanallaştırılır; 1000 ürünlük listede takılma yok (60 fps hedefi).
- Görseller önbellekli (`expo-image`), küçük boyutlu ve lazy yüklenir.
- Supabase sorgularında yalnızca gerekli sütunlar seçilir, sayfalama (20'şer) kullanılır; sık sorgulanan sütunlarda indeks; pgvector için HNSW indeksi.
- Aynı soruya tekrar LLM çağrısı yapılmaz: istek analizi sonuçları kısa süreli önbelleğe alınır (maliyet + hız).
- Fiyat güncelleme işleri arka planda (zamanlanmış görev) çalışır; kullanıcı isteğini bekletmez.

### (iii) Kullanıcı Deneyimi (UX)
- Tüm arayüz **Türkçe**, sade ve "sen" diliyle; teknik terimler (RAM, F/P) kısa açıklamayla.
- Asistan ekranında örnek cümle butonları; kullanıcı ne yazacağını bilmese de başlayabilir.
- **Açıklanabilir öneri:** her önerinin yanında "Neden bu ürün?" (bütçeye uygunluk, öne çıkan özellik, tasarruf, benzerlik %).
- **Şeffaflık:** her fiyatın yanında satıcı adı, **son güncellenme zamanı** ve kaynak; demo veriler "Demo veri" rozetiyle. Eski fiyat güncel gibi gösterilmez.
- Eksik veri açıkça belirtilir ("Bu ürün için yorum analizi mevcut değil").
- Boş, yükleniyor, hata ve çevrimdışı durumlarının her biri için ayrı, yönlendirici ekran.
- Ana ekrandan öneriye en fazla 2 adım; her işlemde görünür geri bildirim (favoriye eklendi, alarm kuruldu).
- Erişilebilirlik: `accessibilityLabel`, ekran okuyucu (TalkBack/VoiceOver) uyumu, en az 44×44 pt dokunma alanı, sistem yazı boyutuna uyum.

### (iv) Front-End Tasarım Kalitesi
- Tek bir **tasarım sistemi** (`theme.ts`): renkler, yazı boyutları, boşluklar, köşe yarıçapları. Bileşenlerde sabit renk/ölçü yazılmaz.
- **ALTIVIA** adı, logosu ve renk paleti tüm ekranlarda tutarlı; uygulama simgesi ve açılış ekranı (splash) markaya uygun.
- "Sıradan alışveriş uygulaması" değil, **yapay zekâ asistanı** hissi: asistan merkezli akış, sade kartlar, gradyan vurgu.
- Ortak bileşen kütüphanesi: `Button`, `ProductCard`, `PriceRow`, `Badge`, `EmptyState`… Tek seferlik stil yazılmaz.
- WCAG AA kontrast (≥ 4.5:1), açık ve koyu tema desteği.
- Boşluklar 4'ün katları (4–8–12–16–24–32); animasyonlar 150–300 ms, `react-native-reanimated` ile akıcı.
- Android ve iOS'ta ekran görüntüsüyle görsel kontrol; küçük (5") ve büyük (6.7") ekranlarda taşma yok.

## Fazlar nasıl kullanılır?
1. Sıradaki fazın dosyasını açın; başındaki "Bağlama eklenecek dosyalar" listesini yapay zekâ asistanına verin.
2. TODO maddelerini sırayla yapın; biten maddeyi `[ ]` → `[x]` yapın.
3. Fazın sonundaki **"4 İlke Kontrolü"** listesini doldurun.
4. Değişiklikleri GitHub'a `faz-N: ...` mesajıyla gönderin (bkz. `GITHUB.md`).
5. Bu dosyadaki durum tablosunu güncelleyip sonraki faza geçin.
