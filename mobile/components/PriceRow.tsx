import { StyleSheet, View } from 'react-native';

import { Badge } from './Badge';
import { Button } from './Button';
import { Text } from './Text';
import { formatAge, formatPrice, isStale } from '@/lib/format';
import { spacing } from '@/theme/theme';

type Props = {
  store: string;
  price: number;
  checkedHoursAgo: number;
  isBest?: boolean;
  currency?: string;
  /** Verilirse "Ürüne git" düğmesi çıkar (satıcı sayfasını açar). */
  onOpen?: () => void;
};

/**
 * Bir satıcının fiyatı: satıcı adı + fiyat + son kontrol zamanı.
 * 7 günden eski fiyat "Eski fiyat" rozetiyle işaretlenir, güncel gibi gösterilmez.
 */
export function PriceRow({ store, price, checkedHoursAgo, isBest, currency, onOpen }: Props) {
  const stale = isStale(checkedHoursAgo);
  const age = formatAge(checkedHoursAgo);

  return (
    <View style={styles.wrap}>
      <View
        style={styles.row}
        accessible
        accessibilityLabel={`${store}, ${formatPrice(price, currency)}, ${age}${stale ? ', eski fiyat, güncel olmayabilir' : ''}${isBest ? ', en düşük fiyat' : ''}`}
      >
        <View style={styles.left}>
          <Text variant="body" style={{ fontWeight: '600' }}>
            {store}
          </Text>
          <Text variant="caption" color={stale ? 'warning' : 'textMuted'}>
            {age}
          </Text>
          {stale ? <Badge label="Eski fiyat · güncel olmayabilir" tone="old" /> : null}
        </View>
        <View style={styles.right}>
          <Text variant="title" color={stale ? 'textMuted' : isBest ? 'saving' : 'text'}>
            {formatPrice(price, currency)}
          </Text>
          {isBest && !stale ? <Badge label="En düşük" tone="saving" /> : null}
        </View>
      </View>
      {onOpen ? (
        <Button
          label="Ürüne git"
          variant="ghost"
          onPress={onOpen}
          accessibilityHint={`${store} ürün sayfasını açar`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  left: { flex: 1, gap: spacing.xs },
  right: { alignItems: 'flex-end', gap: spacing.xs },
});
