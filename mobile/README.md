# mobile/

ALTIVIA mobil uygulaması (Android + iOS): Expo SDK 58, React Native 0.88, TypeScript 6.0, Expo Router.
Sürümler için bkz. `docs/TEKNOLOJILER.md`.

## Çalıştırma
```bash
cd mobile
npm install
npx expo start        # çıkan QR kodu telefondaki Expo Go ile okut
```

## Komutlar
| Komut | Ne yapar |
|---|---|
| `npm run typecheck` | TypeScript kontrolü (`tsc --noEmit`) |
| `npm test` | Birim testleri (Jest) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier ile biçimlendirme |

## Klasörler
- `app/` ekranlar (Expo Router): `(tabs)/` 5 sekme, `sonuclar`, `urun/[id]`, `rapor`, `giris`
- `components/` ortak bileşenler · `theme/` tasarım sistemi (`theme.ts` tek kaynak)
- `lib/` yardımcılar ve geçici durum · `mocks/` demo veri (hepsi `isDemo: true`)
