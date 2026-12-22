import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Badge, DemoBadge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useAppState } from '@/lib/AppState';
import { formatPrice } from '@/lib/format';
import { computeSavings, SAVINGS_ASSUMPTION, type SavingEntry } from '@/lib/savings';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/theme';

const BAR_HEIGHT = 8;

export default function SavingsReportScreen() {
  const router = useRouter();
  const { favorites } = useAppState();
  const summary = useMemo(() => computeSavings(favorites), [favorites]);
  const maxSaving = Math.max(1, ...summary.entries.map((e) => e.saving));

  if (summary.entries.length === 0) {
    return (
      <Screen title="Tasarruf raporu" showBack>
        <EmptyState
          icon="chart"
          title="Henüz tasarruf hesabı yok"
          message="Asistana incelediğin bir ürünü sor (ör. “iPhone 16 yerine daha ucuz ne alabilirim?”). Önerilerden birinde “Bunu seç”e dokununca aradaki fark burada görünür."
          actionLabel="Asistana sor"
          onAction={() => router.push('/asistan')}
        />
        <HiddenNote count={summary.hiddenCount} />
        <AssumptionCard />
      </Screen>
    );
  }

  return (
    <Screen title="Tasarruf raporu" showBack>
      <Card>
        <Text variant="bodySmall" color="textMuted">
          Toplam olası tasarruf
        </Text>
        <Text
          variant="display"
          color="saving"
          accessibilityLabel={`Toplam olası tasarruf ${formatPrice(summary.total)}`}
        >
          {formatPrice(summary.total)}
        </Text>
        <Text variant="caption" color="textMuted">
          {summary.entries.length} seçimden hesaplandı · güncel fiyatlarla
        </Text>
        <View style={styles.badges}>
          {summary.anyDemo ? <DemoBadge /> : null}
          {summary.anyStale ? <Badge label="Eski fiyat içeriyor" tone="old" /> : null}
        </View>
      </Card>

      <Text variant="title" accessibilityRole="header">
        Seçimlerin
      </Text>
      {summary.entries.map((e) => (
        <EntryCard
          key={e.chosenId}
          entry={e}
          max={maxSaving}
          onOpen={() => router.push({ pathname: '/urun/[id]', params: { id: e.chosenId } })}
        />
      ))}
      <HiddenNote count={summary.hiddenCount} />

      <AssumptionCard />
    </Screen>
  );
}

function EntryCard({
  entry,
  max,
  onOpen,
}: {
  entry: SavingEntry;
  max: number;
  onOpen: () => void;
}) {
  const { colors } = useTheme();
  const positive = entry.saving >= 1;
  const label = positive
    ? `${entry.referenceName} yerine ${entry.chosenName}: ${formatPrice(entry.saving)} olası tasarruf`
    : `${entry.referenceName} yerine ${entry.chosenName}: alternatif şu an ${formatPrice(
        Math.abs(entry.saving),
      )} daha pahalı`;
  return (
    <Card onPress={onOpen} accessibilityLabel={label} accessibilityHint="Seçtiğin ürünü açar">
      <Text variant="caption" color="textMuted">
        İncelediğin: {entry.referenceName} · {formatPrice(entry.referencePrice)}
      </Text>
      <Text variant="body" style={styles.bold}>
        Seçtiğin: {entry.chosenName} · {formatPrice(entry.chosenPrice)}
      </Text>
      {positive ? (
        <>
          <View style={[styles.track, { backgroundColor: colors.surface2 }]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.max(4, (entry.saving / max) * 100)}%`,
                  backgroundColor: colors.saving,
                },
              ]}
            />
          </View>
          <Text variant="bodySmall" color="saving" style={styles.bold}>
            ↓ {formatPrice(entry.saving)} olası tasarruf
          </Text>
        </>
      ) : (
        <Text variant="bodySmall" color="danger">
          ↑ Alternatif şu an {formatPrice(Math.abs(entry.saving))} daha pahalı; toplama katılmadı.
        </Text>
      )}
      <View style={styles.badges}>
        {entry.isDemo ? <DemoBadge /> : null}
        {entry.isStale ? <Badge label="Eski fiyat" tone="old" /> : null}
      </View>
    </Card>
  );
}

/** Ürünü katalogdan kalkmış seçimler sessizce kaybolmasın: sayısını söyleriz. */
function HiddenNote({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <Text variant="caption" color="textMuted">
      {count} eski seçimin ürünü artık katalogda yok; toplama katılmadı.
    </Text>
  );
}

function AssumptionCard() {
  return (
    <Card>
      <Text variant="title" accessibilityRole="header">
        Nasıl hesaplandı?
      </Text>
      <Text variant="bodySmall" color="textMuted">
        {SAVINGS_ASSUMPTION}
      </Text>
      <Text variant="bodySmall" color="textMuted">
        • Her iki ürün için de tüm satıcılardaki en düşük fiyat kullanılır.{'\n'}• Ürün artık
        katalogda yoksa o seçim toplama katılmaz.{'\n'}• Alternatif sonradan pahalandıysa o seçim
        toplama katılmaz.{'\n'}• Demo verideki fiyatlar uydurmadır; gerçek tasarruf değildir.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: '700' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  track: { height: BAR_HEIGHT, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: BAR_HEIGHT, borderRadius: radius.pill },
});
