import { StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './Text';
import { formatPrice } from '@/lib/format';
import { spacing } from '@/theme/theme';

type Props = {
  /** Karşılaştırma fiyatı (ör. favoriye eklendiği andaki fiyat) */
  before?: number;
  now: number;
  /** "favoriye eklediğinden beri" gibi bağlam */
  since: string;
};

/** Fiyat değişimi: ok + renk + metin (bilgi yalnızca renkle verilmez). Düşüş = yeşil ↓, artış = kırmızı ↑. */
export function PriceChange({ before, now, since }: Props) {
  if (before === undefined || !Number.isFinite(before)) return null;
  const diff = Math.round(now - before);
  if (Math.abs(diff) < 1) {
    return (
      <Text variant="caption" color="textMuted">
        = {since} fiyat değişmedi
      </Text>
    );
  }
  const down = diff < 0;
  const text = `${since} ${formatPrice(Math.abs(diff))} ${down ? 'düştü' : 'arttı'}`;
  return (
    <View style={styles.row} accessible accessibilityLabel={text}>
      <Icon name={down ? 'down' : 'up'} size={16} color={down ? 'saving' : 'danger'} />
      <Text variant="caption" color={down ? 'saving' : 'danger'} style={styles.bold}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  bold: { fontWeight: '600' },
});
