import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { PriceStatusBadge } from './Badge';
import { Button } from './Button';
import { Card } from './Card';
import { Text } from './Text';
import { formatAge, formatPrice, offerIsStale, priceStatus } from '@/lib/format';
import type { SearchResult } from '@/lib/search';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/theme';

export const RESULT_IMAGE_SIZE = 72;

type Props = {
  item: SearchResult;
  onPress: (id: string) => void;
  /** Karşılaştırma listesinde mi? */
  inCompare?: boolean;
  onToggleCompare?: (id: string) => void;
};

/**
 * Arama sonucu kartı: görsel, ad, en düşük fiyat, satıcı, son kontrol zamanı ve demo rozeti.
 * Uzun listede çok kez çizildiği için React.memo ile sarılı.
 */
function SearchResultCardBase({ item, onPress, inCompare, onToggleCompare }: Props) {
  const { colors } = useTheme();
  const priceInfo = {
    isDemo: item.isDemo || item.bestIsDemo !== false,
    isStale: item.bestIsStale,
    checkedHoursAgo: item.checkedHoursAgo,
  };
  const stale = offerIsStale(priceInfo);
  const status = priceStatus(priceInfo);
  const title = [item.brand, item.name].filter(Boolean).join(' ');
  const age = formatAge(item.checkedHoursAgo);

  return (
    <Card
      onPress={() => onPress(item.id)}
      accessibilityLabel={`${title}, en düşük fiyat ${formatPrice(item.bestPrice)}, ${item.bestStore}, ${age}${stale ? ', eski fiyat' : ''}${status === 'demo' ? ', demo veri' : status === 'live' ? ', güncel fiyat' : ''}`}
      accessibilityHint="Ürün detayını açar"
    >
      <View style={styles.row}>
        {item.imageUrl ? (
          <Image
            source={{ uri: item.imageUrl }}
            style={styles.image}
            contentFit="contain"
            cachePolicy="memory-disk"
            recyclingKey={item.id}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View style={[styles.image, styles.placeholder, { backgroundColor: colors.surface2 }]}>
            <Text variant="caption" color="textMuted">
              Görsel yok
            </Text>
          </View>
        )}
        <View style={styles.info}>
          <Text variant="title" numberOfLines={2}>
            {title}
          </Text>
          {item.variant ? (
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {item.variant}
            </Text>
          ) : null}
          <Text variant="headline" color={stale ? 'textMuted' : 'saving'}>
            {formatPrice(item.bestPrice)}
          </Text>
          <Text variant="caption" color={stale ? 'warning' : 'textMuted'} numberOfLines={2}>
            {item.bestStore} · {age}
            {stale ? ' · eski fiyat, güncel olmayabilir' : ''}
          </Text>
          <PriceStatusBadge status={status} short />
        </View>
      </View>
      {onToggleCompare ? (
        <Button
          label={inCompare ? 'Karşılaştırmada ✓' : 'Karşılaştırmaya ekle'}
          variant={inCompare ? 'primary' : 'ghost'}
          icon="compare"
          onPress={() => onToggleCompare(item.id)}
          accessibilityHint="Ürünü karşılaştırma listesine ekler ya da çıkarır"
        />
      ) : null}
    </Card>
  );
}

export const SearchResultCard = memo(SearchResultCardBase);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  image: { width: RESULT_IMAGE_SIZE, height: RESULT_IMAGE_SIZE, borderRadius: radius.sm },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
});
