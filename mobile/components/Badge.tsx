import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, withAlpha, type ThemeColors } from '@/theme/theme';

type Tone = 'demo' | 'old' | 'live' | 'score' | 'saving' | 'neutral';

const toneColor: Record<Tone, keyof ThemeColors> = {
  // Fiyat durumları üç ayrı renkle ayırt edilir (Faz 8): demo = turkuaz, eski = amber, güncel = yeşil.
  demo: 'accent',
  old: 'warning',
  live: 'saving',
  score: 'primary',
  saving: 'saving',
  neutral: 'textMuted',
};

type Props = {
  label: string;
  tone?: Tone;
  /** Ekran okuyucunun söyleyeceği metin (ör. emojisiz hâli). Verilmezse `label` okunur. */
  spokenLabel?: string;
};

export function Badge({ label, tone = 'neutral', spokenLabel }: Props) {
  const { colors, scheme } = useTheme();
  const key = toneColor[tone];
  // Açık temada zemin daha açık: küçük rozet yazısı beyaz kart üzerinde WCAG AA'yı (≥ 4,5:1) geçsin.
  const fill = scheme === 'light' ? 0.1 : 0.16;
  const fg = tone === 'score' ? colors.text : colors[key];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: withAlpha(colors[key], fill), borderColor: withAlpha(colors[key], 0.5) },
      ]}
      accessible
      accessibilityLabel={spokenLabel ?? label}
    >
      <Text variant="caption" style={{ color: fg, fontWeight: '600' }}>
        {label}
      </Text>
    </View>
  );
}

/** Demo veri rozeti: tüm sahte veriler bununla etiketlenir. */
export function DemoBadge() {
  return <Badge label="Demo veri" tone="demo" spokenLabel="Demo veri, gerçek fiyat değil" />;
}

export type PriceStatus = 'demo' | 'old' | 'live';

/**
 * Fiyatın durumu tek rozetle: Demo veri (uydurma) · Eski fiyat (güncel olmayabilir) · Güncel (izinli kaynaktan, taze).
 * Renk tek başına anlam taşımaz; her rozette metin de vardır (erişilebilirlik).
 */
export function PriceStatusBadge({ status, short }: { status: PriceStatus; short?: boolean }) {
  if (status === 'demo') return <DemoBadge />;
  if (status === 'old')
    return (
      <Badge
        label={short ? 'Eski fiyat' : 'Eski fiyat · güncel olmayabilir'}
        tone="old"
        spokenLabel="Eski fiyat, güncel olmayabilir"
      />
    );
  return <Badge label="Güncel" tone="live" spokenLabel="Güncel fiyat" />;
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
