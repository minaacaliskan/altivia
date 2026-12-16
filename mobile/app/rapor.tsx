import { StyleSheet, View } from 'react-native';

import { DemoBadge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { formatPrice } from '@/lib/format';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/theme';

// DEMO VERİ: gerçek tasarruf hesabı Faz 9'da favoriler ve fiyat geçmişinden yapılacak.
const months = [
  { label: 'Ağu', value: 400 },
  { label: 'Eyl', value: 900 },
  { label: 'Eki', value: 650 },
  { label: 'Kas', value: 1100 },
  { label: 'Ara', value: 1800 },
];

const BAR_AREA_HEIGHT = 120;

export default function SavingsReportScreen() {
  const { colors } = useTheme();
  const total = months.reduce((sum, m) => sum + m.value, 0);
  const max = Math.max(...months.map((m) => m.value));
  const summary = months.map((m) => `${m.label} ${formatPrice(m.value)}`).join(', ');

  return (
    <Screen title="Tasarruf raporu" showBack>
      <Card>
        <Text variant="bodySmall" color="textMuted">
          Son 5 ayda tahmini tasarruf
        </Text>
        <Text variant="display" color="saving">
          {formatPrice(total)}
        </Text>
        <DemoBadge />
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Aylara göre
        </Text>
        <View
          style={styles.bars}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Aylık tasarruf: ${summary}`}
        >
          {months.map((m) => (
            <View key={m.label} style={styles.barCol}>
              <Text variant="caption">{m.value.toLocaleString('tr-TR')}</Text>
              <View
                style={[
                  styles.bar,
                  {
                    height: Math.max(8, (m.value / max) * BAR_AREA_HEIGHT),
                    backgroundColor: colors.saving,
                  },
                ]}
              />
              <Text variant="caption" color="textMuted">
                {m.label}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Nasıl hesaplandı?
        </Text>
        <Text variant="bodySmall" color="textMuted">
          Tasarruf = ilk baktığın en pahalı benzer ürünün fiyatı − seçtiğin ürünün fiyatı. Yalnızca
          favorilediğin ürünler sayılır. Fiyatlar kaynağın son kontrolündeki değerdir.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: spacing.sm,
    minHeight: BAR_AREA_HEIGHT + 40,
  },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs },
  bar: { width: '70%', borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm },
});
