import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DemoBadge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useAppState } from '@/lib/AppState';
import { formatPrice } from '@/lib/format';
import { getCategories } from '@/lib/products';
import type { CategoryId } from '@/mocks/products';
import { computePriceDrops, computeSavings } from '@/lib/savings';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing } from '@/theme/theme';

const examples: { category: CategoryId; text: string; note: string }[] = [
  {
    category: 'laptop',
    text: 'Ders ve yazılım için 55.000 TL altı laptop',
    note: 'Asistan bütçeni ve kullanım amacını anlar',
  },
  {
    category: 'kulaklik',
    text: 'Koşu için 3.000 TL altı kablosuz kulaklık',
    note: 'İhtiyacına uygun ürünleri fiyatla karşılaştırır',
  },
  {
    category: 'cilt-bakimi',
    text: 'Yağlı cildim için 600 TL’ye kadar SPF 50 güneş kremi',
    note: 'Cilt tipini ve istediğin özellikleri dikkate alır',
  },
  {
    category: 'telefon',
    text: 'Üniversite için 25.000 TL altı telefon',
    note: 'Her önerinin nedenini açıklar',
  },
  {
    category: 'ayakkabi',
    text: '42 numara koşu ayakkabısı, 3.500 TL altı',
    note: 'Numarana uygun olmayan ürünü önermez',
  },
];

export default function HomeScreen() {
  const categories = getCategories();
  const router = useRouter();
  const { colors } = useTheme();
  const { favorites } = useAppState();
  // Rapor ve Profil ekranıyla aynı hesap: ana sayfada farklı bir tutar görünmemeli.
  const savings = useMemo(() => computeSavings(favorites), [favorites]);
  const priceDrops = useMemo(() => computePriceDrops(favorites).slice(0, 3), [favorites]);
  const hasSavings = savings.entries.length > 0;

  return (
    <Screen title="Merhaba! Ne arıyorsun?" hasTabBar>
      <Pressable
        onPress={() => router.push('/asistan')}
        accessibilityRole="button"
        accessibilityLabel="Asistana yaz"
        accessibilityHint="Ne aradığını kendi cümlenle yazabilirsin"
        style={({ pressed }) => [
          styles.search,
          { backgroundColor: colors.surface2, borderColor: colors.border },
          pressed && { opacity: 0.8 },
        ]}
      >
        <Icon name="search" size={22} color="textMuted" />
        <Text color="textMuted">Örn. 25.000 TL altı telefon</Text>
      </Pressable>
      <Button
        label="Ürün adına göre ara"
        icon="search"
        variant="ghost"
        onPress={() => router.push('/ara')}
        accessibilityHint="Ürün adı veya markayla arar, fiyata ve kategoriye göre filtreler"
      />

      <Card
        onPress={() => router.push('/rapor')}
        accessibilityLabel={
          hasSavings
            ? `Olası tasarrufun ${formatPrice(savings.total)}. Tasarruf raporunu aç`
            : 'Tasarruf raporunu aç'
        }
      >
        <View style={styles.between}>
          <Text variant="bodySmall" color="textMuted">
            Olası tasarrufun
          </Text>
          {savings.anyDemo ? <DemoBadge /> : null}
        </View>
        <View style={styles.between}>
          {hasSavings ? (
            <Text variant="display" color="saving">
              {formatPrice(savings.total)}
            </Text>
          ) : (
            <Text style={styles.flex}>
              Asistanın önerdiği bir alternatifi seçince burada görünür.
            </Text>
          )}
          <Text variant="bodySmall" color="textMuted">
            Raporu gör <Icon name="chevron" size={16} color="textMuted" />
          </Text>
        </View>
      </Card>

      <View style={styles.section}>
        <Text variant="title" accessibilityRole="header">
          Kategoriler
        </Text>
        <View style={styles.wrap}>
          {categories.map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              onPress={() => router.push({ pathname: '/sonuclar', params: { kategori: c.id } })}
              accessibilityHint={`${c.name} ürünlerini listeler`}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="title" accessibilityRole="header">
          Şunu dene
        </Text>
        {/* Kataloğunda ürün olmayan kategori için örnek gösterilmez. */}
        {examples
          .filter((e) => categories.some((c) => c.id === e.category))
          .map((e) => (
            <Card
              key={e.text}
              onPress={() => router.push({ pathname: '/asistan', params: { ornek: e.text } })}
              accessibilityLabel={e.text}
              accessibilityHint="Asistan ekranında bu cümleyi açar"
            >
              <Text>“{e.text}”</Text>
              <Text variant="bodySmall" color="textMuted">
                {e.note}
              </Text>
            </Card>
          ))}
      </View>

      {priceDrops.length ? (
        <Card>
          <Text variant="title" accessibilityRole="header">
            Favorilerinde fiyatı düşenler
          </Text>
          {priceDrops.map((d) => (
            <View
              key={d.id}
              style={styles.between}
              accessible
              accessibilityLabel={`${d.name}, eklediğinden beri ${formatPrice(d.amount)} düştü${d.isDemo ? ', demo veri' : ''}`}
            >
              <Text style={styles.flex}>{d.name}</Text>
              {d.isDemo ? <DemoBadge /> : null}
              <Text color="saving" style={{ fontWeight: '700' }}>
                <Icon name="down" size={16} color="saving" /> {formatPrice(d.amount)}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
