import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, withAlpha, type ThemeColors } from '@/theme/theme';

type Tone = 'demo' | 'old' | 'score' | 'saving' | 'neutral';

const toneColor: Record<Tone, keyof ThemeColors> = {
  demo: 'warning',
  old: 'warning',
  score: 'primary',
  saving: 'saving',
  neutral: 'textMuted',
};

type Props = {
  label: string;
  tone?: Tone;
};

export function Badge({ label, tone = 'neutral' }: Props) {
  const { colors } = useTheme();
  const key = toneColor[tone];
  const fg = tone === 'score' ? colors.text : colors[key];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: withAlpha(colors[key], 0.16), borderColor: withAlpha(colors[key], 0.5) },
      ]}
      accessible
      accessibilityLabel={label}
    >
      <Text variant="caption" style={{ color: fg, fontWeight: '600' }}>
        {label}
      </Text>
    </View>
  );
}

/** Demo veri rozeti: tüm sahte veriler bununla etiketlenir. */
export function DemoBadge() {
  return <Badge label="Demo veri" tone="demo" />;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
