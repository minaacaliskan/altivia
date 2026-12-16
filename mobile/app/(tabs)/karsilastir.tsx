import { useRouter } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Badge, DemoBadge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useAppState } from '@/lib/AppState';
import { formatAge, formatPrice } from '@/lib/format';
import { getCategory, getProduct, lowestOffer } from '@/lib/products';
import type { Product } from '@/mocks/products';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/theme';

const LABEL_WIDTH = 96;
const COLUMN_WIDTH = 132;

export default function CompareScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { compareIds, toggleCompare } = useAppState();
  const items = useMemo(
    () => compareIds.map((id) => getProduct(id)).filter((p): p is Product => !!p),
    [compareIds],
  );

  // Satırlar: ürünlerin kategorilerindeki özellikler (tekrarsız, sıralı).
  const specKeys = useMemo(() => {
    const keys: string[] = [];
    items.forEach((p) =>
      getCategory(p.categoryId)?.specKeys.forEach((k) => !keys.includes(k) && keys.push(k)),
    );
    return keys;
  }, [items]);

  if (items.length < 2) {
    return (
      <Screen title="Karşılaştır" hasTabBar>
        <EmptyState
          icon="compare"
          title={items.length === 0 ? 'Karşılaştıracak ürün yok' : 'Bir ürün daha seç'}
          message="Ürün detayından “Karşılaştırmaya ekle”ye dokun ya da asistandan sonuç listesi iste. En fazla 3 ürün karşılaştırılır."
          actionLabel="Asistana sor"
          onAction={() => router.push('/asistan')}
        />
      </Screen>
    );
  }

  const cheapest = items.reduce((a, b) => (lowestOffer(a).price <= lowestOffer(b).price ? a : b));
  const topScore = items.reduce((a, b) => (a.score >= b.score ? a : b));

  return (
    <Screen title="Karşılaştır" hasTabBar>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator
        contentContainerStyle={styles.tableScroll}
      >
        <View style={[styles.table, { borderColor: colors.border }]}>
          <Row label="" header>
            {items.map((p) => (
              <Cell key={p.id}>
                <Text style={{ fontWeight: '700' }}>{p.name}</Text>
                <Button label="Çıkar" variant="ghost" onPress={() => toggleCompare(p.id)} />
              </Cell>
            ))}
          </Row>
          <Row label="Fiyat">
            {items.map((p) => (
              <Cell key={p.id}>
                <Text
                  style={{ fontWeight: '700' }}
                  color={p.id === cheapest.id ? 'saving' : 'text'}
                >
                  {formatPrice(lowestOffer(p).price)}
                </Text>
              </Cell>
            ))}
          </Row>
          {specKeys.map((key) => (
            <Row key={key} label={key}>
              {items.map((p) => (
                <Cell key={p.id}>
                  <Text variant="bodySmall" color={p.specs[key] ? 'text' : 'textMuted'}>
                    {p.specs[key] ?? 'Bilgi yok'}
                  </Text>
                </Cell>
              ))}
            </Row>
          ))}
          <Row label="F/P puanı">
            {items.map((p) => (
              <Cell key={p.id}>
                <Badge label={p.score.toFixed(1)} tone="score" />
              </Cell>
            ))}
          </Row>
          <Row label="Kontrol">
            {items.map((p) => (
              <Cell key={p.id}>
                <Text variant="caption" color="textMuted">
                  {formatAge(lowestOffer(p).checkedHoursAgo)}
                </Text>
              </Cell>
            ))}
          </Row>
        </View>
      </ScrollView>

      <Card>
        <View style={styles.between}>
          <Text variant="title" accessibilityRole="header">
            Özet
          </Text>
          <DemoBadge />
        </View>
        <Text>
          En iyi fiyat/performans <Text style={{ fontWeight: '700' }}>{topScore.name}</Text> (
          {topScore.score.toFixed(1)}).
          {cheapest.id !== topScore.id
            ? ` ${cheapest.name}, ${formatPrice(lowestOffer(topScore).price - lowestOffer(cheapest).price)} daha ucuz ama puanı daha düşük.`
            : ' Aynı zamanda en ucuz seçenek.'}
        </Text>
      </Card>
    </Screen>
  );
}

function Row({
  label,
  header,
  children,
}: {
  label: string;
  header?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.row, { borderBottomColor: colors.border }, header && { borderBottomWidth: 2 }]}
    >
      <View style={[styles.labelCell, { backgroundColor: colors.surface2 }]}>
        <Text variant="caption" color="textMuted" style={{ fontWeight: '600' }}>
          {label}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Cell({ children }: { children: ReactNode }) {
  return <View style={styles.cell}>{children}</View>;
}

const styles = StyleSheet.create({
  tableScroll: { paddingBottom: spacing.xs },
  table: { borderWidth: 1, borderRadius: radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row', borderBottomWidth: 1 },
  labelCell: { width: LABEL_WIDTH, padding: spacing.sm, justifyContent: 'center' },
  cell: { width: COLUMN_WIDTH, padding: spacing.sm, gap: spacing.xs, justifyContent: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
