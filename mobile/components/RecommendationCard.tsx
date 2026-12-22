import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, DemoBadge, PriceStatusBadge } from './Badge';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';
import { formatAge, formatPrice, isStale } from '@/lib/format';
import { hoursSince, type Recommendation } from '@/lib/recommend';
import { offerSourceLabel } from '@/lib/sources';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing, withAlpha } from '@/theme/theme';

type Props = {
  item: Recommendation;
  /** Referans ürün adı ("iPhone 15'e göre ... daha uygun" için). */
  referenceLabel?: string | null;
  /** Ürün katalogda (uygulamada) açılabiliyorsa verilir. */
  onOpen?: () => void;
  /** İncelenen ürünün yerine bu alternatifi seçer (Faz 9 · tasarruf raporu). */
  onChoose?: () => void;
  /** Bu alternatif zaten seçildi */
  chosen?: boolean;
};

/** F/P 0–100 gelir; uygulamanın geri kalanıyla aynı olsun diye 10 üzerinden gösterilir. */
const fpText = (fp: number) => (fp / 10).toFixed(1);

const FP_HELP =
  'F/P puanı formülle hesaplanır, yapay zekâ puan vermez. ' +
  'Önce ürünün özellikleri (işlemci, RAM, pil, kamera…) senin amacına göre ağırlıklandırılıp ' +
  '"uygunluk" puanı çıkar. Sonra fiyata bölünüp listedeki en verimli ürünle kıyaslanır. ' +
  'F/P = %75 uygunluk + %25 fiyat verimliliği. Eksik bilgi varsa puan "kısmi veri" olarak işaretlenir.';

/** Öneri kartı: en iyi seçim vurgusu, F/P ve tasarruf rozetleri, "Neden bu ürün?" açılır bölümü. */
export const RecommendationCard = memo(function RecommendationCard({
  item,
  referenceLabel,
  onOpen,
  onChoose,
  chosen,
}: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(item.isBest);
  const [showHelp, setShowHelp] = useState(false);
  const { product, offer, scores, reason } = item;
  const hours = hoursSince(offer.checkedAt);
  const stale = offer.isStale || (hours !== null && isStale(hours));
  const name = product.variant ? `${product.modelName} ${product.variant}` : product.modelName;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: item.isBest ? colors.primary : colors.border,
          borderWidth: item.isBest ? 2 : 1,
        },
      ]}
    >
      {item.isBest ? (
        <View
          style={[styles.bestTag, { backgroundColor: colors.primary }]}
          accessible
          accessibilityLabel="En mantıklı seçim"
        >
          <Icon name="check" size={14} color="onPrimary" />
          <Text variant="caption" color="onPrimary" style={styles.bold}>
            En mantıklı seçim
          </Text>
        </View>
      ) : null}

      <View style={styles.header}>
        <Text variant="body" style={[styles.bold, styles.flex]} numberOfLines={2}>
          {item.rank}. {name}
        </Text>
        <Text variant="body" style={styles.bold}>
          {formatPrice(offer.price, offer.currency)}
        </Text>
      </View>

      <Text variant="caption" color="textMuted">
        {offer.storeName}
        {hours !== null ? ` · ${formatAge(hours)}` : ''}
      </Text>

      <View style={styles.row}>
        <Badge
          label={`F/P ${fpText(scores.fp)}${scores.fpPartial ? ' · kısmi' : ''}`}
          spokenLabel={`Fiyat performans puanı 10 üzerinden ${fpText(scores.fp)}${
            scores.fpPartial ? ', kısmi veriyle hesaplandı' : ''
          }`}
          tone="score"
        />
        {item.savings !== null && item.savings > 0 ? (
          <Badge label={`${formatPrice(item.savings)} tasarruf`} tone="saving" />
        ) : null}
        {scores.similarity !== null ? (
          <Badge label={`%${Math.round(scores.similarity * 100)} benzer`} tone="neutral" />
        ) : null}
        {product.isDemo || offer.isDemo ? <DemoBadge /> : null}
        {stale ? (
          <PriceStatusBadge status="old" short />
        ) : product.isDemo || offer.isDemo ? null : (
          <PriceStatusBadge status="live" />
        )}
        <Pressable
          onPress={() => setShowHelp((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel="F/P puanı nasıl hesaplanır?"
          accessibilityState={{ expanded: showHelp }}
          hitSlop={8}
          style={[styles.help, { borderColor: colors.border }]}
        >
          <Text variant="caption" style={styles.bold}>
            ?
          </Text>
        </Pressable>
      </View>

      {showHelp ? (
        <Text variant="caption" color="textMuted" accessibilityLiveRegion="polite">
          {FP_HELP}
        </Text>
      ) : null}

      {reason.summary ? <Text variant="bodySmall">{reason.summary}</Text> : null}

      <Pressable
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel="Neden bu ürün?"
        style={({ pressed }) => [
          styles.toggle,
          pressed && { backgroundColor: withAlpha(colors.primary, 0.08) },
        ]}
      >
        <Text variant="bodySmall" color="accent" style={styles.bold}>
          Neden bu ürün?
        </Text>
        <Icon name={open ? 'up' : 'down'} size={16} color="accent" />
      </Pressable>

      {open ? (
        <View style={styles.details}>
          {reason.budgetRemaining !== null ? (
            <Line
              label="Bütçe"
              value={
                reason.budgetRemaining >= 1
                  ? `${formatPrice(reason.budgetRemaining)} altında`
                  : 'Bütçenin sınırında'
              }
            />
          ) : null}
          {item.savings !== null && referenceLabel ? (
            <Line
              label="Tasarruf"
              value={`${referenceLabel} modeline göre ${formatPrice(item.savings)} daha uygun`}
            />
          ) : null}
          {scores.similarity !== null ? (
            <Line label="Benzerlik" value={`%${Math.round(scores.similarity * 100)}`} />
          ) : null}
          {reason.highlights.map((h) => (
            <Line key={h} label="Öne çıkan" value={h} />
          ))}
          {reason.weaknesses.map((w) => (
            <Line key={w} label="Dikkat" value={w} warn />
          ))}
          {reason.missing.length ? (
            <Line
              label="Bilgi yok"
              value={`${reason.missing.join(', ')} (puan bu bilgiler olmadan hesaplandı)`}
            />
          ) : null}
          <Text variant="caption" color="textMuted">
            Uygunluk {scores.suitability ?? '—'}/100 · Fiyat verimliliği {scores.efficiency}/100
          </Text>
          <Text variant="caption" color="textMuted">
            Fiyat kaynağı: {offer.storeName}
            {offer.source ? ` (${offerSourceLabel(offer.source)})` : ''}
          </Text>
        </View>
      ) : null}

      {onChoose ? (
        <Button
          label={chosen ? '✓ Seçildi' : 'Bunu seç'}
          variant={chosen ? 'ghost' : 'primary'}
          disabled={chosen}
          onPress={onChoose}
          accessibilityHint={
            referenceLabel
              ? `${referenceLabel} yerine bunu seçer, favorilere ekler ve tasarruf raporuna yazar`
              : 'Favorilere ekler ve tasarruf raporuna yazar'
          }
        />
      ) : null}
      {onOpen ? <Button label="Ürünü incele" variant="ghost" onPress={onOpen} /> : null}
    </View>
  );
});

function Line({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View style={styles.line} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="caption" color={warn ? 'warning' : 'textMuted'} style={styles.lineLabel}>
        {label}
      </Text>
      <Text variant="bodySmall" style={styles.flex}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: spacing.md, gap: spacing.sm },
  bestTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  header: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  help: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
  },
  details: { gap: spacing.xs },
  line: { flexDirection: 'row', gap: spacing.sm },
  lineLabel: { width: 72, paddingTop: 2 },
});
