import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useIsOnline } from '@/lib/network';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/theme';

/**
 * İnternet yokken ekranın üstünde görünen küçük şerit. Dokunmayı engellemez (pointerEvents none);
 * ekran okuyucu bağlantı kopunca bir kez okur. Bağlantı gelince kendiliğinden kaybolur.
 */
export function OfflineBanner() {
  const isOnline = useIsOnline();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  if (isOnline) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { top: insets.top + spacing.xs }]}>
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="assertive"
        style={[styles.pill, { backgroundColor: colors.surface2, borderColor: colors.warning }]}
      >
        <Text variant="bodySmall" color="warning" style={styles.bold}>
          ≈ Çevrimdışısın
        </Text>
        <Text variant="caption" color="textMuted">
          İnternet gelince kaldığın yerden devam edebilirsin.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
  pill: {
    borderWidth: 1,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  bold: { fontWeight: '700' },
});
