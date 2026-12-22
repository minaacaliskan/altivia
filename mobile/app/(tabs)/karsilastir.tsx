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
import { buildRows, prosAndCons } from '@/lib/compare';
import { formatAge, formatPrice, fpText } from '@/lib/format';
import { getCategory, getProduct, lowestOffer } from '@/lib/products';
import type { Product } from '@/mocks/products';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, withAlpha } from '@/theme/theme';

const LABEL_WIDTH = 96;
const COLUMN_WIDTH = 132;

export default function CompareScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { compareIds, toggleCompare, setCompareIds } = useAppState();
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

  const rows = useMemo(() => buildRows(items, specKeys, formatPrice), [items, specKeys]);
  const summary = useMemo(() => prosAndCons(rows, items.length), [rows, items.length]);

  if (items.length < 2) {
    return (
      <Screen title="Karşılaştır" hasTabBar>
        <EmptyState
          icon="compare"
          title={items.length === 0 ? 'Karşılaştıracak ürün yok' : 'Bir ürün daha seç'}
          message="Arama sonuçlarında ya da ürün detayında “Karşılaştırmaya ekle”ye dokun. Aynı kategoriden en fazla 3 ürün karşılaştırılır."
          actionLabel="Ürün ara"
          onAction={() => router.push('/ara')}
          secondaryLabel="Asistana sor"
          onSecondary={() => router.push('/asistan')}
        />
      </Screen>
    );
  }

  // Telefon ile laptop gibi farklı kategoriler anlamlı kıyaslanamaz.
  if (new Set(items.map((p) => p.categoryId)).size > 1) {
    return (
      <Screen title="Karşılaştır" hasTabBar>
        <EmptyState
          icon="warning"
          tone="warning"
          title="Farklı kategoriler karşılaştırılamaz"
          message="Telefon ile laptop gibi farklı türdeki ürünlerin özellikleri birbirine uymaz. Aynı kategoriden ürünler seçerek tekrar dene."
          actionLabel="Listeyi temizle"
          onAction={() => setCompareIds([])}
        />
      </Screen>
    );
  }

  const cheapest = items.reduce((a, b) => (lowestOffer(a).price <= lowestOffer(b).price ? a : b));
  const scored = items.filter((p) => p.score !== null);
  const topScore = scored.length
    ? scored.reduce((a, b) => ((a.score ?? 0) >= (b.score ?? 0) ? a : b))
    : null;

  return (
    <Screen title="Karşılaştır" hasTabBar>
      <Text variant="caption" color="textMuted">
        ✓ işareti her satırdaki en iyi değeri gösterir. Tabloyu yana kaydırarak tüm ürünleri
        görebilirsin.
      </Text>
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
          {rows.map((row) => (
            <Row key={row.key} label={row.label}>
              {items.map((p, index) => {
                const text = row.cells[index];
                const isBest = row.best.includes(index);
                return (
                  <Cell key={p.id} highlight={isBest}>
                    {row.kind === 'score' && text ? (
                      <Badge label={isBest ? `✓ ${text}` : text} tone="score" />
                    ) : (
                      <Text
                        variant={row.kind === 'price' ? 'body' : 'bodySmall'}
                        color={isBest ? 'saving' : text ? 'text' : 'textMuted'}
                        style={isBest || row.kind === 'price' ? { fontWeight: '700' } : undefined}
                        accessibilityLabel={`${row.label}: ${text ?? 'Bilgi yok'}${isBest ? ', en iyi değer' : ''}`}
                      >
                        {isBest ? '✓ ' : ''}
                        {text ?? 'Bilgi yok'}
                      </Text>
                    )}
                  </Cell>
                );
              })}
            </Row>
          ))}
          <Row label="Kontrol">
            {items.map((p) => (
              <Cell key={p.id}>
                <Text variant="caption" color="textMuted">
                  {lowestOffer(p).store}
                </Text>
                <Text variant="caption" color="textMuted">
                  {formatAge(lowestOffer(p).checkedHoursAgo)}
                </Text>
              </Cell>
            ))}
          </Row>
        </View>
      </ScrollView>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Artılar ve eksiler
        </Text>
        {items.map((p, index) => (
          <View key={p.id} style={styles.pc}>
            <Text style={{ fontWeight: '700' }}>{p.name}</Text>
            <Text variant="bodySmall" color="saving">
              Artı:{' '}
              {summary[index].pros.length ? summary[index].pros.join(', ') : 'öne çıkan yönü yok'}
            </Text>
            <Text variant="bodySmall" color="textMuted">
              Eksi:{' '}
              {summary[index].cons.length ? summary[index].cons.join(', ') : 'belirgin eksisi yok'}
            </Text>
          </View>
        ))}
        <Text variant="caption" color="textMuted">
          Yalnızca tablodaki sayısal farklardan çıkarılır; bilgisi eksik satırlar sayılmaz.
        </Text>
      </Card>

      <Card>
        <View style={styles.between}>
          <Text variant="title" accessibilityRole="header">
            Özet
          </Text>
          {items.some((p) => p.isDemo) ? <DemoBadge /> : null}
        </View>
        {topScore ? (
          <Text>
            En iyi fiyat/performans <Text style={{ fontWeight: '700' }}>{topScore.name}</Text> (
            {fpText(topScore.score, topScore.scorePartial)}).
            {cheapest.id !== topScore.id
              ? ` ${cheapest.name}, ${formatPrice(lowestOffer(topScore).price - lowestOffer(cheapest).price)} daha ucuz ama puanı daha düşük.`
              : ' Aynı zamanda en ucuz seçenek.'}
          </Text>
        ) : (
          <Text>
            Bu ürünlerin F/P puanı yok (özellik bilgisi yetersiz). En ucuz seçenek{' '}
            <Text style={{ fontWeight: '700' }}>{cheapest.name}</Text>.
          </Text>
        )}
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

function Cell({ children, highlight }: { children: ReactNode; highlight?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.cell, highlight && { backgroundColor: withAlpha(colors.saving, 0.14) }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  tableScroll: { paddingBottom: spacing.xs },
  table: { borderWidth: 1, borderRadius: radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row', borderBottomWidth: 1 },
  labelCell: { width: LABEL_WIDTH, padding: spacing.sm, justifyContent: 'center' },
  cell: { width: COLUMN_WIDTH, padding: spacing.sm, gap: spacing.xs, justifyContent: 'center' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pc: { gap: spacing.xs },
});
