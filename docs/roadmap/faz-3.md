# Faz 3 – Mobil Uygulama Ekranlarının Geliştirilmesi

**Amaç:** Faz 2 tasarımlarını Expo ile çalışan ekranlara dönüştürmek (şimdilik sahte/demo veriyle).
**Süre:** 1.5 hafta · **Durum:** 🔄 Devam ediyor (kod yazıldı; telefonda deneme ve ölçümler bekliyor)
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/02-performans-hiz.mdc` + `04-tasarim-kalitesi.mdc`

## TODO – Kurulum
- [x] `npx create-expo-app@latest mobile` (TypeScript şablonu, Expo SDK 58)
- [ ] Expo Go ile telefonda aç, "Hello ALTIVIA" gör
- [x] ESLint + Prettier ayarları; `npx tsc --noEmit` hatasız
- [x] Klasör yapısı: `app/` (ekranlar), `components/`, `theme/`, `lib/`, `mocks/`

## TODO – Tasarım sistemi
- [x] `theme/theme.ts`: renkler (açık/koyu), yazı boyutları, boşluklar, köşe yarıçapları
- [x] Ortak bileşenler: `Button`, `Input`, `Badge`, `ProductCard`, `PriceRow`, `EmptyState`, `Skeleton`
- [x] Uygulama simgesi ve splash ekranını `app.json`'a ekle

## TODO – Ekranlar (Expo Router)
- [x] Alt sekme menüsü: Ana sayfa · Asistan · Karşılaştır · Favoriler · Profil
- [x] Ana sayfa, asistan sohbet ekranı, sonuç listesi, ürün detayı
- [x] Karşılaştırma, favoriler, tasarruf raporu, profil, giriş/kayıt
- [x] `mocks/products.ts`: konsept prototipteki 31 demo ürün (hepsi `isDemo: true`)
- [x] Boş / yükleniyor (iskelet) / hata durumları

## Teslim çıktısı
- Expo Go'da tüm ekranları gezilebilen, demo veriyle çalışan uygulama

## Yapılanlar ve notlar
- `tsc --noEmit` ve `expo lint` hatasız; `expo export --platform android` paketleme başarılı (1667 modül).
- **Demo ürünler:** `docs/prototip/` içinde yalnızca 3 ürün var; "31 demo ürünlük" konsept prototip depoda bulunmuyor.
  Bu yüzden 31 ürün (7 laptop, 7 telefon, 7 kulaklık, 5 televizyon, 5 küçük ev aleti) yeniden uyduruldu; ilk 3'ü prototiple aynı.
  Orijinal liste varsa `mocks/products.ts` içine taşınabilir.
- **Simgeler:** `@expo/vector-icons` SDK 58 ile hazır gelmiyor; yeni kütüphane onayı beklenirken `components/Icon.tsx`
  Unicode simge kullanıyor. Kütüphane onaylanırsa yalnızca bu dosya değişir.
- **Paket kurulumu:** `npx expo install` ortamda `api.expo.dev`'e erişemediği için paketler şablonun SDK 58 sürümleriyle
  elle yazıldı; eslint/prettier `npm install -D` ile eklendi. Kendi bilgisayarında `npx expo install --check` çalıştırıp uyumu doğrula.
- **Açılış:** Uygulama doğrudan ana sayfada açılır (hız ilkesi); giriş ekranı Profil'den açılır. Gerçek giriş Faz 4'te.
- **Çevrimdışı durumu:** `EmptyState` bileşeni hazır; ağ durumunu algılamak için `@react-native-community/netinfo` gerekir
  (yeni kütüphane, onay bekliyor) — Faz 4–5'te bağlanacak.
- Hata ekranını denemek için: `/sonuclar?durum=hata`.

## Kalan (senin yapacakların)
- [ ] `cd mobile && npm install && npx expo start` → Expo Go ile telefonda aç, tüm ekranları gez
- [ ] Android ve iOS ekran görüntüsü kontrolü (5" ve 6.7"), açık/koyu tema
- [ ] Açılış süresini ölç (< 2 sn hedefi) ve buraya yaz
- [ ] Uygulama simgesi/splash'in cihazda doğru göründüğünü kontrol et (adaptive icon kırpılması)

## 4 İlke Kontrolü
- [x] **Güvenlik:** Kodda gizli anahtar yok; `.env` `.gitignore`'da
- [ ] **Performans:** Listeler `FlatList` ile; görseller `expo-image`; açılış < 2 sn
- [ ] **UX:** Her ekranda geri dönüş yolu ve boş durum mesajı var; demo veriler rozetli
- [ ] **Tasarım:** Bileşenlerde sabit renk/ölçü yok, hepsi `theme.ts`'den; Android ve iOS ekran görüntüleri kontrol edildi
