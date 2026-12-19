import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DemoBadge } from './Badge';
import { Card } from './Card';
import { Skeleton } from './Skeleton';
import { Text } from './Text';
import { formatPrice } from '@/lib/format';
import { fetchPriceHistory, shortDay, type HistoryResult } from '@/lib/priceHistory';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, withAlpha } from '@/theme/theme';

const CHART_HEIGHT = 120;
const DAYS = 30;

type Props = { productId: string; target?: number };

/**
 * Son 30 günün günlük en düşük fiyatı, sütun grafik olarak (ek grafik kütüphanesi yok; View ile çizilir).
 * Tasarruf rengi (yeşil) marka sistemiyle aynı; hedef fiyat varsa kesik çizgiyle gösterilir.
 */
export function PriceHistoryChart({ productId, target }: Props) {
  const { colors } = useTheme();
  // Sonuç hangi ürüne aitse onunla saklanır; ürün değişince eski sonuç değil iskelet görünür.
  const [loaded, setLoaded] = useState<{ id: string; result: HistoryResult } | null>(null);
  const state: HistoryResult | 'loading' = loaded?.id === productId ? loaded.result : 'loading';

  useEffect(() => {
    let alive = true;
    fetchPriceHistory(productId, DAYS).then(
      (result) => alive && setLoaded({ id: productId, result }),
      () => alive && setLoaded({ id: productId, result: { status: 'error' } }),
    );
    return () => {
      alive = false;
    };
  }, [productId]);

  return (
    <Card>
      <Text variant="title" accessibilityRole="header">
        Fiyat geçmişi (30 gün)
      </Text>
      <Body state={state} target={target} colors={colors} />
    </Card>
  );
}

function Body({
  state,
  target,
  colors,
}: {
  state: HistoryResult | 'loading';
  target?: number;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  if (state === 'loading') return <Skeleton height={CHART_HEIGHT} />;
  if (state.status === 'unsupported') {
    return (
      <Text variant="bodySmall" color="textMuted">
        Bu fiyat kaynağı için geçmiş tutulmuyor (cihazdaki demo katalog). Fiyat geçmişi,
        veritabanına bağlıyken görünür.
      </Text>
    );
  }
  if (state.status === 'error') {
    return (
      <Text variant="bodySmall" color="textMuted">
        Fiyat geçmişi şu an alınamadı. İnternetini kontrol edip sayfayı yeniden aç.
      </Text>
    );
  }
  const points = state.points;
  if (points.length < 2) {
    return (
      <Text variant="bodySmall" color="textMuted">
        Henüz yeterli fiyat geçmişi yok. Fiyat her kontrol edildiğinde kaydedilir; birkaç gün sonra
        grafik burada görünecek.
      </Text>
    );
  }

  const prices = points.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const first = points[0];
  const last = points[points.length - 1];
  // Ölçek en düşüğün biraz altından başlar: küçük değişimler de görünsün.
  const floor = Math.max(0, Math.min(min, target ?? min) * 0.95);
  const top = Math.max(max, target ?? max);
  const scale = (v: number) => Math.max(4, ((v - floor) / (top - floor || 1)) * CHART_HEIGHT);
  const change = last.price - first.price;
  const anyDemo = points.some((p) => p.isDemo);
  const summary =
    `${shortDay(first.day)} ile ${shortDay(last.day)} arası. En düşük ${formatPrice(min)}, ` +
    `en yüksek ${formatPrice(max)}, son ${formatPrice(last.price)}.` +
    (target ? ` Hedefin ${formatPrice(target)}.` : '');

  return (
    <View style={styles.gap}>
      <View style={styles.stats}>
        <Stat label="En düşük" value={formatPrice(min)} color="saving" />
        <Stat label="En yüksek" value={formatPrice(max)} />
        <Stat label="Son" value={formatPrice(last.price)} />
      </View>

      <View
        style={[styles.chart, { borderColor: colors.border }]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Fiyat geçmişi grafiği. ${summary}`}
      >
        {target && target > floor && target <= top ? (
          <View
            style={[styles.target, { bottom: scale(target), borderColor: colors.accent }]}
            pointerEvents="none"
          >
            <Text variant="caption" color="accent" style={styles.targetLabel}>
              Hedef {formatPrice(target)}
            </Text>
          </View>
        ) : null}
        {points.map((p, i) => (
          <View
            key={p.day}
            style={[
              styles.bar,
              {
                height: scale(p.price),
                backgroundColor:
                  i === points.length - 1 ? colors.saving : withAlpha(colors.saving, 0.45),
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.between}>
        <Text variant="caption" color="textMuted">
          {shortDay(first.day)}
        </Text>
        <Text variant="caption" color="textMuted">
          {shortDay(last.day)}
        </Text>
      </View>

      <Text variant="caption" color={change < 0 ? 'saving' : change > 0 ? 'danger' : 'textMuted'}>
        {change === 0
          ? '= Bu dönemde en düşük fiyat değişmedi'
          : `${change < 0 ? '↓' : '↑'} Dönem başından beri ${formatPrice(Math.abs(change))} ${
              change < 0 ? 'düştü' : 'arttı'
            }`}
      </Text>
      <Text variant="caption" color="textMuted">
        Her gün için tüm satıcılardaki en düşük fiyat. Fiyatın olmadığı günler grafikte yer almaz.
      </Text>
      {anyDemo ? <DemoBadge /> : null}
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: 'saving' }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="bodySmall" color={color ?? 'text'} style={styles.bold}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  stat: { flex: 1, minWidth: 90 },
  bold: { fontWeight: '700' },
  chart: {
    height: CHART_HEIGHT + spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    borderBottomWidth: 1,
    paddingTop: spacing.sm,
  },
  bar: { flex: 1, borderTopLeftRadius: radius.sm / 2, borderTopRightRadius: radius.sm / 2 },
  target: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  targetLabel: { position: 'absolute', right: 0, top: -spacing.lg },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
});
