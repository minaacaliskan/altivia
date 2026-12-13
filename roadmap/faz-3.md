# Faz 3 – Mobil Uygulama Ekranlarının Geliştirilmesi

**Amaç:** Faz 2 tasarımlarını Expo ile çalışan ekranlara dönüştürmek (şimdilik sahte/demo veriyle).
**Süre:** 1.5 hafta · **Durum:** ⬜ Yapılacak
**Bağlama eklenecek dosyalar:** bu dosya + `.cursor/rules/02-performans-hiz.mdc` + `04-tasarim-kalitesi.mdc`

## TODO – Kurulum
- [ ] `npx create-expo-app@latest mobile` (TypeScript şablonu, Expo SDK 58)
- [ ] Expo Go ile telefonda aç, "Hello ALTIVIA" gör
- [ ] ESLint + Prettier ayarları; `npx tsc --noEmit` hatasız
- [ ] Klasör yapısı: `app/` (ekranlar), `components/`, `theme/`, `lib/`, `mocks/`

## TODO – Tasarım sistemi
- [ ] `theme/theme.ts`: renkler (açık/koyu), yazı boyutları, boşluklar, köşe yarıçapları
- [ ] Ortak bileşenler: `Button`, `Input`, `Badge`, `ProductCard`, `PriceRow`, `EmptyState`, `Skeleton`
- [ ] Uygulama simgesi ve splash ekranını `app.json`'a ekle

## TODO – Ekranlar (Expo Router)
- [ ] Alt sekme menüsü: Ana sayfa · Asistan · Karşılaştır · Favoriler · Profil
- [ ] Ana sayfa, asistan sohbet ekranı, sonuç listesi, ürün detayı
- [ ] Karşılaştırma, favoriler, tasarruf raporu, profil, giriş/kayıt
- [ ] `mocks/products.ts`: konsept prototipteki 31 demo ürün (hepsi `isDemo: true`)
- [ ] Boş / yükleniyor (iskelet) / hata durumları

## Teslim çıktısı
- Expo Go'da tüm ekranları gezilebilen, demo veriyle çalışan uygulama

## 4 İlke Kontrolü
- [ ] **Güvenlik:** Kodda gizli anahtar yok; `.env` `.gitignore`'da
- [ ] **Performans:** Listeler `FlatList` ile; görseller `expo-image`; açılış < 2 sn
- [ ] **UX:** Her ekranda geri dönüş yolu ve boş durum mesajı var; demo veriler rozetli
- [ ] **Tasarım:** Bileşenlerde sabit renk/ölçü yok, hepsi `theme.ts`'den; Android ve iOS ekran görüntüleri kontrol edildi
