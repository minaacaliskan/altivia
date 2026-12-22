import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AlarmSheet } from '@/components/AlarmSheet';
import { Badge, DemoBadge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { FavoriteButton } from '@/components/FavoriteButton';
import { PriceHistoryChart } from '@/components/PriceHistoryChart';
import { PriceRow } from '@/components/PriceRow';
import { useAlarmNotice } from '@/components/PushPermissionSheet';
import { ScoreBar } from '@/components/ScoreBar';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { MAX_COMPARE, useAppState } from '@/lib/AppState';
import { openStoreLink } from '@/lib/links';
import { offerSourceLabel } from '@/lib/sources';
import { formatPrice, offerIsStale } from '@/lib/format';
import { filterProducts, getCategory, getProduct, lowestOffer } from '@/lib/products';
import { spacing } from '@/theme/theme';

export default function ProductDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { alarms, setAlarm, compareIds, toggleCompare, isFavorite, toggleFavorite } = useAppState();
  const { showToast } = useToast();
  const { afterAlarmSaved, sheet } = useAlarmNotice();
  const [alarmOpen, setAlarmOpen] = useState(false);

  const product = id ? getProduct(id) : undefined;

  // "Neden bu ürün?" gerekçeleri veriden hesaplanır; uydurma bilgi yazılmaz.
  const reasons = useMemo(() => {
    if (!product) return [];
    const same = filterProducts({ categoryId: product.categoryId });
    const best = lowestOffer(product).price;
    const prices = same.map((p) => lowestOffer(p).price);
    const average = prices.reduce((a, b) => a + b, 0) / prices.length;
    const rank = same.findIndex((p) => p.id === product.id) + 1;
    const list = [`Fiyat/performans sıralamasında ${same.length} üründen ${rank}. sırada.`];
    if (best < average)
      list.push(`Kategori ortalamasından ${formatPrice(average - best)} daha ucuz.`);
    else list.push(`Kategori ortalamasından ${formatPrice(best - average)} daha pahalı.`);
    const saving = Math.max(...product.offers.map((o) => o.price)) - best;
    if (saving > 0) list.push(`Satıcılar arasında ${formatPrice(saving)} fiyat farkı var.`);
    return list;
  }, [product]);

  if (!product) {
    return (
      <Screen title="Ürün bulunamadı" showBack>
        <EmptyState
          icon="search"
          title="Bu ürünü bulamadık"
          message="Ürün kaldırılmış ya da bağlantı eski olabilir."
          actionLabel="Ana sayfaya dön"
          onAction={() => router.replace('/')}
        />
      </Screen>
    );
  }

  const category = getCategory(product.categoryId);
  const best = lowestOffer(product);
  const offers = [...product.offers].sort((a, b) => a.price - b.price);
  const inCompare = compareIds.includes(product.id);

  const onToggleCompare = () => {
    const result = toggleCompare(product.id);
    if (result === 'full') showToast(`En fazla ${MAX_COMPARE} ürün karşılaştırılabilir`);
    else if (result === 'other-category')
      showToast('Yalnızca aynı kategorideki ürünler karşılaştırılır');
    else showToast(result === 'added' ? 'Karşılaştırmaya eklendi' : 'Karşılaştırmadan çıkarıldı');
  };

  const onOpenStore = async (url: string | undefined, store: string) => {
    const opened = await openStoreLink(url);
    if (!opened) showToast(`${store} sayfası açılamadı. Bağlantı geçersiz olabilir.`);
  };

  return (
    <Screen
      title={product.name}
      showBack
      headerRight={<FavoriteButton productId={product.id} productName={product.name} />}
    >
      <View style={styles.badges}>
        {product.isDemo ? <DemoBadge /> : null}
        {category ? <Badge label={category.name} tone="neutral" /> : null}
      </View>

      <Text color="textMuted">{product.summary}</Text>

      <Card>
        <ScoreBar score={product.score} partial={product.scorePartial} />
        <Text variant="caption" color="textMuted">
          F/P = fiyat/performans: ürünün özelliklerinin (işlemci, RAM, pil…) aynı kategorideki
          ürünlere göre fiyatına oranla ne kadar iyi olduğunu gösterir. Formülle hesaplanır;
          asistandaki öneri puanı ise senin amacına göre ayrıca hesaplanır.
          {product.scorePartial ? ' "Kısmi": bazı özellik bilgileri eksik.' : ''}
        </Text>
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Neden bu ürün?
        </Text>
        {reasons.map((r) => (
          <Text key={r} variant="bodySmall">
            • {r}
          </Text>
        ))}
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Özellikler
        </Text>
        {(category?.specKeys ?? Object.keys(product.specs)).map((key) => {
          const value = product.specs[key];
          return (
            <View
              key={key}
              style={styles.specRow}
              accessible
              accessibilityLabel={`${key}: ${value ?? 'Bilgi yok'}`}
            >
              <Text variant="bodySmall" color="textMuted">
                {key}
              </Text>
              <Text variant="bodySmall" color={value ? 'text' : 'textMuted'}>
                {value ?? 'Bilgi yok'}
              </Text>
            </View>
          );
        })}
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Yorum analizi
        </Text>
        {/* Yalnızca kullanım izni olan yorumlar analiz edilir; şu an izinli bir yorum kaynağı yok (Faz 8 raporu). */}
        <Text variant="bodySmall" color="textMuted">
          Bu ürün için yorum analizi mevcut değil. Yorumları yalnızca kullanım izni olan
          kaynaklardan alıyoruz; şu an böyle bir kaynak bağlı değil.
        </Text>
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Satıcı fiyatları
        </Text>
        {product.variant ? (
          <Text variant="caption" color="textMuted">
            Bu fiyatlar yalnızca “{product.variant}” varyantı içindir.
          </Text>
        ) : null}
        {offers.map((o, index) => (
          <PriceRow
            key={o.store}
            store={o.store}
            price={o.price}
            currency={o.currency}
            checkedHoursAgo={o.checkedHoursAgo}
            isDemo={product.isDemo || o.isDemo !== false}
            isStale={o.isStale}
            isBest={index === 0}
            onOpen={o.url ? () => onOpenStore(o.url, o.store) : undefined}
          />
        ))}
        {offers.some((o) => offerIsStale(o)) ? (
          <Text variant="caption" color="warning">
            Eski fiyatlar gri gösterilir: kaynak bir süredir güncellenemedi, satıcıda değişmiş
            olabilir.
          </Text>
        ) : null}
        <Text variant="caption" color="textMuted">
          {product.isDemo
            ? 'Satıcılar ve fiyatlar uydurmadır (demo veri); gerçek bir alışveriş fiyatı değildir.'
            : `Kaynak: ${[...new Set(offers.flatMap((o) => (o.source ? [offerSourceLabel(o.source)] : [])))].join(', ') || 'belirtilmemiş'}. Fiyat satıcıda değişmiş olabilir; satın almadan önce satıcı sayfasından doğrula.`}
        </Text>
      </Card>

      <PriceHistoryChart productId={product.id} target={alarms[product.id]} />

      <Button
        label={
          alarms[product.id] ? `Alarm: ${formatPrice(alarms[product.id])} altı` : 'Fiyat alarmı kur'
        }
        icon="alarm"
        variant="ghost"
        onPress={() => setAlarmOpen(true)}
      />
      <Button
        label={inCompare ? 'Karşılaştırmadan çıkar' : 'Karşılaştırmaya ekle'}
        icon="compare"
        variant={inCompare ? 'ghost' : 'primary'}
        onPress={onToggleCompare}
      />

      <AlarmSheet
        visible={alarmOpen}
        productName={product.name}
        currentPrice={best.price}
        currentTarget={alarms[product.id]}
        onClose={() => setAlarmOpen(false)}
        onSave={(target) => {
          // Alarm kurulan ürün favorilere de eklenir: takip ettiğin her şey Favoriler ekranında görünür.
          if (target !== null && !isFavorite(product.id)) toggleFavorite(product.id);
          setAlarm(product.id, target);
          setAlarmOpen(false);
          void afterAlarmSaved(target);
        }}
      />
      {sheet}
    </Screen>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
});
