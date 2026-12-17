import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Chip } from './Chip';
import { Input } from './Input';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { sortLabels, type SortKey } from '@/lib/search';
import { spacing } from '@/theme/theme';

export type Filters = {
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  sort: SortKey;
};

type Props = {
  visible: boolean;
  filters: Filters;
  /** Seçili kategorinin markaları; boşsa marka bölümü gizlenir. */
  brands: string[];
  onClose: () => void;
  onApply: (next: Filters) => void;
};

/** Yalnızca rakamları tutar ("24.999" → "24999"); boşsa undefined. */
function parsePrice(text: string): number | undefined {
  const digits = text.replace(/\D/g, '');
  return digits ? Number(digits) : undefined;
}

/** Filtre ve sıralama penceresi: fiyat aralığı, marka, sıralama. */
export function FilterSheet({ visible, filters, brands, onClose, onApply }: Props) {
  return (
    <Sheet visible={visible} title="Filtrele ve sırala" onClose={onClose}>
      {/* Pencere kapalıyken içerik çizilmez; her açılışta geçerli filtrelerle yeniden başlar. */}
      <FilterForm filters={filters} brands={brands} onApply={onApply} />
    </Sheet>
  );
}

function FilterForm({ filters, brands, onApply }: Pick<Props, 'filters' | 'brands' | 'onApply'>) {
  const [min, setMin] = useState(filters.minPrice?.toString() ?? '');
  const [max, setMax] = useState(filters.maxPrice?.toString() ?? '');
  const [brand, setBrand] = useState<string | undefined>(filters.brand);
  const [sort, setSort] = useState<SortKey>(filters.sort);

  const minValue = parsePrice(min);
  const maxValue = parsePrice(max);
  const rangeError =
    minValue !== undefined && maxValue !== undefined && minValue > maxValue
      ? 'En düşük fiyat, en yüksek fiyattan büyük olamaz.'
      : undefined;

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.priceRow}>
          <View style={styles.flex}>
            <Input
              label="En düşük fiyat (TL)"
              value={min}
              onChangeText={setMin}
              keyboardType="number-pad"
              maxLength={9}
              placeholder="0"
            />
          </View>
          <View style={styles.flex}>
            <Input
              label="En yüksek fiyat (TL)"
              value={max}
              onChangeText={setMax}
              keyboardType="number-pad"
              maxLength={9}
              placeholder="Sınırsız"
            />
          </View>
        </View>
        {rangeError ? (
          <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
            {rangeError}
          </Text>
        ) : null}

        {brands.length > 0 ? (
          <View style={styles.group}>
            <Text variant="bodySmall" color="textMuted">
              Marka
            </Text>
            <View style={styles.wrap}>
              <Chip label="Hepsi" selected={!brand} onPress={() => setBrand(undefined)} />
              {brands.map((b) => (
                <Chip
                  key={b}
                  label={b}
                  selected={brand === b}
                  onPress={() => setBrand(brand === b ? undefined : b)}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.group}>
          <Text variant="bodySmall" color="textMuted">
            Sıralama
          </Text>
          <View style={styles.wrap}>
            {(Object.keys(sortLabels) as SortKey[]).map((key) => (
              <Chip
                key={key}
                label={sortLabels[key]}
                selected={sort === key}
                onPress={() => setSort(key)}
              />
            ))}
          </View>
          <Text variant="caption" color="textMuted">
            Fiyat/performans (F/P) sıralaması puan hesabı hazır olunca eklenecek.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.actions}>
        <Button
          label="Uygula"
          disabled={!!rangeError}
          onPress={() => onApply({ brand, minPrice: minValue, maxPrice: maxValue, sort })}
        />
        <Button
          label="Temizle"
          variant="ghost"
          onPress={() => onApply({ sort: 'price_asc' })}
          accessibilityHint="Fiyat, marka ve sıralama seçimlerini sıfırlar"
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 380 },
  content: { gap: spacing.md },
  priceRow: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  group: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.sm },
});
