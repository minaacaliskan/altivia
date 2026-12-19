import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/theme';

type Props = {
  /** 0–10 arası fiyat/performans puanı; null = bilgi yetersiz, puan yok */
  score: number | null;
  /** Eksik bilgiyle hesaplandı */
  partial?: boolean;
};

/** F/P puanı: sayı + çubuk. Renk tek başına bilgi taşımaz; puan her zaman yazıyla da görünür. */
export function ScoreBar({ score, partial = false }: Props) {
  const { colors } = useTheme();
  if (score === null) {
    return (
      <View style={styles.wrap} accessible>
        <View style={styles.labels}>
          <Text variant="bodySmall" color="textMuted">
            Fiyat/performans
          </Text>
          <Text variant="bodySmall" color="textMuted">
            Puan yok
          </Text>
        </View>
        <Text variant="caption" color="textMuted">
          Bu ürünün özellik bilgisi puan hesaplamak için yeterli değil. Puanı tahminle vermiyoruz.
        </Text>
      </View>
    );
  }
  const percent = Math.max(0, Math.min(100, score * 10));
  return (
    <View
      style={styles.wrap}
      accessible
      accessibilityLabel={`Fiyat performans puanı: ${score.toFixed(1)} üzerinden 10${partial ? ', kısmi veriyle hesaplandı' : ''}`}
    >
      <View style={styles.labels}>
        <Text variant="bodySmall" color="textMuted">
          Fiyat/performans
        </Text>
        <Text variant="bodySmall" style={{ fontWeight: '700' }}>
          {score.toFixed(1)} / 10{partial ? ' · kısmi' : ''}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.surface2 }]}>
        <View style={[styles.fill, { width: `${percent}%`, backgroundColor: colors.primary }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
});
