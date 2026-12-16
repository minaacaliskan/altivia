// ALTIVIA tasarım sistemi – renk, boşluk, yazı ve köşe ölçülerinin TEK kaynağı.
// Bileşenlerde sabit renk (#...) veya sabit ölçü yazılmaz; hepsi buradan okunur.
// Değerler docs/marka-rehberi.md ile birebir aynıdır (WCAG AA kontrastı orada hesaplandı).

export const palettes = {
  dark: {
    bg: '#0B1020',
    surface: '#131A30',
    surface2: '#1A2340',
    border: '#27325A',
    text: '#E8ECFF',
    textMuted: '#8F9AC4',
    primary: '#6C5CE7',
    onPrimary: '#FFFFFF',
    accent: '#22D3EE',
    saving: '#34D399',
    warning: '#FBBF24',
    danger: '#F87171',
  },
  light: {
    bg: '#F6F7FB',
    surface: '#FFFFFF',
    surface2: '#EEF0F8',
    border: '#D5D9EC',
    text: '#0B1020',
    textMuted: '#4A5578',
    primary: '#5B4BD5',
    onPrimary: '#FFFFFF',
    accent: '#0E7490',
    saving: '#047857',
    warning: '#92400E',
    danger: '#B91C1C',
  },
} as const;

export type ThemeColors = { [K in keyof typeof palettes.dark]: string };
export type ThemeScheme = 'light' | 'dark';

/** Boşluk ölçeği (4'ün katları). */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Köşe yarıçapları: küçük, kart, rozet. */
export const radius = { sm: 8, card: 16, pill: 999 } as const;

/** Yazı stilleri (sistem yazı tipi; ek font yüklenmez). */
export const typography = {
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  bodySmall: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  headline: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
} as const;
export type TypographyVariant = keyof typeof typography;

/** Animasyon süreleri (ms): 150–300 arası. */
export const motion = { fast: 150, normal: 250, slow: 300 } as const;

/** Erişilebilirlik: en küçük dokunma alanı (pt). */
export const minTouch = 44;

/** Tek bir yerden saydam renk türetir (örn. rozet zemini). `hex` = '#RRGGBB'. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
