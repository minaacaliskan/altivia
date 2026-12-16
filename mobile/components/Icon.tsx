import { Text as RNText } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/theme';

// Şimdilik yeni kütüphane eklemeden Unicode simgeler kullanılıyor.
// İleride @expo/vector-icons eklenirse yalnızca bu dosya değişir.
const glyphs = {
  home: '⌂',
  assistant: '✦',
  compare: '⇄',
  heart: '♡',
  heartFilled: '♥',
  profile: '◉',
  back: '‹',
  search: '⌕',
  send: '➤',
  alarm: '◷',
  warning: '⚠',
  down: '↓',
  up: '↑',
  chart: '▥',
  check: '✓',
  offline: '≈',
  chevron: '›',
} as const;

export type IconName = keyof typeof glyphs;

type Props = {
  name: IconName;
  size?: number;
  color?: keyof ThemeColors;
};

/** Süs simgesi: ekran okuyuculardan gizlenir; anlam her zaman yanındaki metindedir. */
export function Icon({ name, size = 20, color = 'text' }: Props) {
  const { colors } = useTheme();
  return (
    <RNText
      accessible={false}
      importantForAccessibility="no"
      style={{ color: colors[color], fontSize: size, lineHeight: size + 4, textAlign: 'center' }}
    >
      {glyphs[name]}
    </RNText>
  );
}
