import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Badge, PriceStatusBadge } from './Badge';
import { Card } from './Card';
import { Text } from './Text';
import { fpText, formatAge, formatPrice, offerIsStale, priceStatus } from '@/lib/format';
import { lowestOffer } from '@/lib/products';
import type { Product } from '@/mocks/products';
import { spacing } from '@/theme/theme';

type Props = {
  product: Product;
  /** "Neden bu ürün?" gibi kısa gerekçe satırı */
  reason?: string;
  onPress: (id: string) => void;
};

/** Liste kartı. Listelerde çok sayıda çizildiği için React.memo ile sarılı. */
function ProductCardBase({ product, reason, onPress }: Props) {
  const best = lowestOffer(product);
  const stale = offerIsStale(best);
  const fp = fpText(product.score, product.scorePartial);

  return (
    <Card
      onPress={() => onPress(product.id)}
      accessibilityLabel={`${product.name}, ${formatPrice(best.price)}${fp ? `, fiyat/performans ${fp}` : ''}`}
      accessibilityHint="Ürün detayını açar"
    >
      <View style={styles.top}>
        <Text variant="title" style={styles.name}>
          {product.name}
        </Text>
        <PriceStatusBadge status={product.isDemo ? 'demo' : priceStatus(best)} short />
      </View>
      <Text variant="bodySmall" color="textMuted">
        {product.summary}
      </Text>
      <View style={styles.priceRow}>
        <Text variant="headline" color="saving">
          {formatPrice(best.price)}
        </Text>
        {fp ? <Badge label={`F/P ${fp}`} tone="score" /> : null}
      </View>
      <Text variant="caption" color={stale ? 'warning' : 'textMuted'}>
        {best.store} · {formatAge(best.checkedHoursAgo)}
        {stale ? ' · eski fiyat' : ''}
      </Text>
      {reason ? (
        <Text variant="bodySmall" color="accent">
          Neden bu ürün? {reason}
        </Text>
      ) : null}
    </Card>
  );
}

export const ProductCard = memo(ProductCardBase);

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  name: { flex: 1 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
