import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AlarmSheet } from '@/components/AlarmSheet';
import { PriceStatusBadge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { useAppState } from '@/lib/AppState';
import { formatAge, formatPrice, offerIsStale, priceStatus } from '@/lib/format';
import { getProduct, lowestOffer } from '@/lib/products';
import type { Product } from '@/mocks/products';
import { spacing } from '@/theme/theme';

export default function FavoritesScreen() {
  const router = useRouter();
  const { favoriteIds, alarms, setAlarm, toggleFavorite } = useAppState();
  const { showToast } = useToast();
  const [alarmFor, setAlarmFor] = useState<Product | null>(null);

  const favorites = useMemo(
    () => favoriteIds.map((id) => getProduct(id)).filter((p): p is Product => !!p),
    [favoriteIds],
  );

  const remove = useCallback(
    (p: Product) => {
      toggleFavorite(p.id);
      showToast(`${p.name} favorilerden çıkarıldı`);
    },
    [toggleFavorite, showToast],
  );

  const renderItem = useCallback(
    ({ item }: { item: Product }) => {
      const best = lowestOffer(item);
      const target = alarms[item.id];
      const stale = offerIsStale(best);
      return (
        <Card
          onPress={() => router.push({ pathname: '/urun/[id]', params: { id: item.id } })}
          accessibilityLabel={`${item.name}, ${formatPrice(best.price)}`}
          accessibilityHint="Ürün detayını açar"
        >
          <View style={styles.between}>
            <Text variant="title" style={styles.flex}>
              {item.name}
            </Text>
            <PriceStatusBadge status={item.isDemo ? 'demo' : priceStatus(best)} short />
          </View>
          <Text variant="headline" color="saving">
            {formatPrice(best.price)}
          </Text>
          <Text variant="caption" color={stale ? 'warning' : 'textMuted'}>
            {best.store} · {formatAge(best.checkedHoursAgo)}
            {stale ? ' · eski fiyat' : ''}
          </Text>
          <Text variant="bodySmall" color="textMuted">
            {target ? `Alarm: ${formatPrice(target)} altına inince haber ver` : 'Alarm yok'}
          </Text>
          <View style={styles.actions}>
            <View style={styles.flex}>
              <Button
                label={target ? 'Alarmı düzenle' : 'Alarm kur'}
                icon="alarm"
                variant="ghost"
                onPress={() => setAlarmFor(item)}
              />
            </View>
            <View style={styles.flex}>
              <Button label="Çıkar" variant="ghost" onPress={() => remove(item)} />
            </View>
          </View>
        </Card>
      );
    },
    [alarms, remove, router],
  );

  return (
    <Screen title="Favoriler" scroll={false} hasTabBar>
      <FlatList
        data={favorites}
        keyExtractor={(p) => p.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <EmptyState
            icon="heart"
            title="Henüz favorin yok"
            message="Beğendiğin ürünün kalp simgesine dokun, fiyatı düşünce haber verelim."
            actionLabel="Asistana sor"
            onAction={() => router.push('/asistan')}
          />
        }
      />
      {alarmFor ? (
        <AlarmSheet
          visible
          productName={alarmFor.name}
          currentPrice={lowestOffer(alarmFor).price}
          currentTarget={alarms[alarmFor.id]}
          onClose={() => setAlarmFor(null)}
          onSave={(target) => {
            setAlarm(alarmFor.id, target);
            showToast(target ? `Alarm kuruldu: ${formatPrice(target)} altı` : 'Alarm kaldırıldı');
            setAlarmFor(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: spacing.lg, flexGrow: 1 },
  separator: { height: spacing.md },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
