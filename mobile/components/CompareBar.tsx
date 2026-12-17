import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Text } from './Text';
import { MAX_COMPARE, useAppState } from '@/lib/AppState';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/theme';

/**
 * Alt çubuk: karşılaştırmaya eklenen ürün sayısını gösterir ve karşılaştırmaya götürür.
 * Hiç ürün seçilmediyse görünmez.
 */
export function CompareBar() {
  const router = useRouter();
  const { colors } = useTheme();
  const { compareIds, setCompareIds } = useAppState();

  if (compareIds.length === 0) return null;

  const ready = compareIds.length >= 2;
  return (
    <View
      style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}
      accessibilityRole="summary"
    >
      <View style={styles.info}>
        <Text variant="bodySmall" style={{ fontWeight: '700' }}>
          {compareIds.length}/{MAX_COMPARE} ürün seçildi
        </Text>
        <Text variant="caption" color="textMuted">
          {ready ? 'Yan yana karşılaştırabilirsin.' : 'Karşılaştırmak için bir ürün daha seç.'}
        </Text>
      </View>
      <Button label="Temizle" variant="ghost" onPress={() => setCompareIds([])} />
      <Button label="Karşılaştır" disabled={!ready} onPress={() => router.push('/karsilastir')} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
  },
  info: { flex: 1 },
});
