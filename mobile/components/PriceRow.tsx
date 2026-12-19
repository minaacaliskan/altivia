import { StyleSheet, View } from 'react-native';

import { Badge, PriceStatusBadge } from './Badge';
import { Button } from './Button';
import { Text } from './Text';
import { formatAge, formatPrice, offerIsStale, priceStatus } from '@/lib/format';
import { spacing } from '@/theme/theme';

type Props = {
  store: string;
  price: number;
  checkedHoursAgo: number;
  isBest?: boolean;
  currency?: string;
  /** Demo (uydurma) fiyat mı? Bilinmiyorsa demo sayılır. */
  isDemo?: boolean;
  /** Veritabanının "güncel olmayabilir" işareti; yoksa 7 gün kuralı */
  isStale?: boolean;
  /** Verilirse "Ürüne git" düğmesi çıkar (satıcı sayfasını açar). */
  onOpen?: () => void;
};

/**
 * Bir satıcının fiyatı: satıcı adı + fiyat + son kontrol zamanı.
 * Her fiyatta durum rozeti: Demo veri / Eski fiyat (güncel olmayabilir) / Güncel. Eski fiyat gri gösterilir.
 */
export function PriceRow({
  store,
  price,
  checkedHoursAgo,
  isBest,
  currency,
  isDemo,
  isStale,
  onOpen,
}: Props) {
  const stale = offerIsStale({ isStale, checkedHoursAgo });
  const status = priceStatus({ isDemo, isStale, checkedHoursAgo });
  const age = formatAge(checkedHoursAgo);

  return (
    <View style={styles.wrap}>
      <View
        style={styles.row}
        accessible
        accessibilityLabel={`${store}, ${formatPrice(price, currency)}, ${age}${status === 'demo' ? ', demo veri' : ''}${stale ? ', eski fiyat, güncel olmayabilir' : status === 'live' ? ', güncel' : ''}${isBest ? ', en düşük fiyat' : ''}`}
      >
        <View style={styles.left}>
          <Text variant="body" style={{ fontWeight: '600' }}>
            {store}
          </Text>
          <Text variant="caption" color={stale ? 'warning' : 'textMuted'}>
            {age}
          </Text>
          <View style={styles.badges}>
            <PriceStatusBadge status={status} />
            {status === 'demo' && stale ? <PriceStatusBadge status="old" short /> : null}
          </View>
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
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  right: { alignItems: 'flex-end', gap: spacing.xs },
});
