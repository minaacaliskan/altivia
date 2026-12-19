import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AlarmSheet } from '@/components/AlarmSheet';
import { Badge, PriceStatusBadge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { PriceChange } from '@/components/PriceChange';
import { useAlarmNotice } from '@/components/PushPermissionSheet';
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
  const { favoriteIds, favorites, alarms, setAlarm, toggleFavorite, pendingCount } = useAppState();
  const { showToast } = useToast();
  const { afterAlarmSaved, sheet } = useAlarmNotice();
  const [alarmFor, setAlarmFor] = useState<Product | null>(null);

  const products = useMemo(
    () => favoriteIds.map((id) => getProduct(id)).filter((p): p is Product => !!p),
    [favoriteIds],
  );
  // Katalogdan kaldırılmış ürünler sessizce kaybolmasın: sayısını söyleriz.
  const missing = favoriteIds.length - products.length;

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
      const meta = favorites[item.id];
      const reached = target !== undefined && best.price <= target && !stale;
      const reference = meta?.referenceId ? getProduct(meta.referenceId) : undefined;
      return (
        <Card
          onPress={() => router.push({ pathname: '/urun/[id]', params: { id: item.id } })}
          accessibilityLabel={`${item.name}, en düşük fiyat ${formatPrice(best.price)}${
            reached ? ', hedef fiyatının altında' : ''
          }`}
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
            En düşük: {best.store} · {formatAge(best.checkedHoursAgo)}
            {stale ? ' · eski fiyat' : ''}
          </Text>
          <PriceChange
            before={meta?.priceAtSave}
            now={best.price}
            since="Favoriye eklediğinden beri"
          />
          {reference ? (
            <Text variant="caption" color="textMuted">
              {reference.name} yerine seçtin
            </Text>
          ) : null}
          {reached ? (
            <Badge
              label="✓ Hedef fiyatının altında"
              tone="saving"
              spokenLabel="Hedef fiyatının altında"
            />
          ) : null}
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
    [alarms, favorites, remove, router],
  );

  return (
    <Screen title="Favoriler" scroll={false} hasTabBar>
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        initialNumToRender={8}
        windowSize={7}
        ListHeaderComponent={
          pendingCount || missing > 0 ? (
            <View style={styles.header}>
              {pendingCount ? (
                <Text variant="caption" color="warning" accessibilityLiveRegion="polite">
                  ≈ {pendingCount} değişiklik bu cihazda bekliyor; internet gelince kaydedilecek.
                </Text>
              ) : null}
              {missing > 0 ? (
                <Text variant="caption" color="textMuted">
                  {missing} favori ürün artık katalogda yok, listede gösterilmiyor.
                </Text>
              ) : null}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <EmptyState
            icon="heart"
            title="Henüz favorin yok"
            message="Beğendiğin ürünün kalp simgesine dokun; fiyatını takip edelim, düşünce haber verelim."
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
            setAlarmFor(null);
            void afterAlarmSaved(target);
          }}
        />
      ) : null}
      {sheet}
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
  header: { gap: spacing.xs, marginBottom: spacing.md },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
});
