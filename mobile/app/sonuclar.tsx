import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ProductCard } from '@/components/ProductCard';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { useAppState } from '@/lib/AppState';
import { formatPrice, fpText } from '@/lib/format';
import { filterProducts, getCategory, lowestOffer } from '@/lib/products';
import type { CategoryId, Product } from '@/mocks/products';
import { spacing } from '@/theme/theme';

// Demo: gerçek aramada bu bekleme sunucudan gelecek (hedef < 1 sn).
const LOADING_MS = 600;

export default function ResultsScreen() {
  const router = useRouter();
  const { setCompareIds } = useAppState();
  // `durum=hata` yalnızca hata ekranını denemek içindir (demo).
  const { kategori, butce, amac, durum } = useLocalSearchParams<{
    kategori?: string;
    butce?: string;
    amac?: string;
    durum?: string;
  }>();

  const categoryId = kategori as CategoryId | undefined;
  const category = categoryId ? getCategory(categoryId) : undefined;
  const maxBudget = butce ? Number(butce) : undefined;

  // Parametreler değişince yeniden "yükleniyor" göster; süre dolunca sonuçlar açılır.
  const queryKey = `${kategori}|${butce}|${durum}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setLoadedKey(queryKey), LOADING_MS);
    return () => clearTimeout(t);
  }, [queryKey]);
  const loading = loadedKey !== queryKey;

  const results = useMemo(() => filterProducts({ categoryId, maxBudget }), [categoryId, maxBudget]);

  const title = [category?.name ?? 'Tüm ürünler', maxBudget ? `≤ ${formatPrice(maxBudget)}` : null]
    .filter(Boolean)
    .join(' · ');

  const reasonFor = useCallback(
    (product: Product, index: number): string => {
      const best = lowestOffer(product).price;
      const parts: string[] = [];
      const fp = fpText(product.score, product.scorePartial);
      if (index === 0 && fp) parts.push(`Listenin en iyi fiyat/performansı (${fp}).`);
      if (maxBudget && best <= maxBudget)
        parts.push(`Bütçenin ${formatPrice(maxBudget - best)} altında.`);
      if (parts.length === 0)
        parts.push(
          fp ? `Fiyat/performans puanı ${fp}.` : 'F/P puanı için özellik bilgisi yetersiz.',
        );
      return parts.join(' ');
    },
    [maxBudget],
  );

  const openProduct = useCallback(
    (id: string) => router.push({ pathname: '/urun/[id]', params: { id } }),
    [router],
  );

  const compareTop = useCallback(() => {
    setCompareIds(results.slice(0, 3).map((p) => p.id));
    router.push('/karsilastir');
  }, [results, router, setCompareIds]);

  // `durum` olmadan aynı sayfayı yeniden aç; tanımsız parametreler eklenmez.
  const retry = useCallback(() => {
    const params: Record<string, string> = {};
    if (kategori) params.kategori = kategori;
    if (butce) params.butce = butce;
    if (amac) params.amac = amac;
    router.replace({ pathname: '/sonuclar', params });
  }, [router, kategori, butce, amac]);

  const chips = (
    <View style={styles.chips}>
      {amac ? <Badge label={amac} tone="neutral" /> : null}
      {maxBudget ? <Badge label={`Bütçe ≤ ${formatPrice(maxBudget)}`} tone="neutral" /> : null}
      <Button label="Düzelt" variant="ghost" onPress={() => router.push('/asistan')} />
    </View>
  );

  let body;
  if (loading) {
    body = (
      <View
        style={styles.pad}
        accessibilityRole="progressbar"
        accessibilityLabel="Sonuçlar yükleniyor"
      >
        <Text color="textMuted" accessibilityLiveRegion="polite">
          Ürünleri ve fiyatları karşılaştırıyorum…
        </Text>
        <Skeleton height={132} />
        <Skeleton height={132} />
        <Skeleton height={132} />
      </View>
    );
  } else if (durum === 'hata') {
    body = (
      <EmptyState
        icon="warning"
        tone="danger"
        title="Öneri hazırlanamadı"
        message="Asistan zamanında cevap vermedi. Tekrar deneyebilirsin."
        actionLabel="Tekrar dene"
        onAction={retry}
        secondaryLabel="Asistana dön"
        onSecondary={() => router.push('/asistan')}
      />
    );
  } else if (results.length === 0) {
    const cheapest = filterProducts({ categoryId })
      .map((p) => lowestOffer(p).price)
      .sort((a, b) => a - b)[0];
    body = (
      <EmptyState
        icon="search"
        title="Bu bütçeyle sonuç çıkmadı"
        message={
          cheapest
            ? `Bu kategorideki en ucuz ürün ${formatPrice(cheapest)}. Bütçeyi biraz artırmayı dene.`
            : 'Başka bir kategori ya da farklı kelimelerle tekrar dene.'
        }
        actionLabel="Asistanla düzelt"
        onAction={() => router.push('/asistan')}
      />
    );
  } else {
    body = (
      <FlatList
        data={results}
        keyExtractor={(p) => p.id}
        renderItem={({ item, index }) => (
          <ProductCard product={item} reason={reasonFor(item, index)} onPress={openProduct} />
        )}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        initialNumToRender={6}
        windowSize={7}
        ListFooterComponent={
          results.length >= 2 ? (
            <View style={styles.footer}>
              <Button
                label={`İlk ${Math.min(3, results.length)} ürünü karşılaştır`}
                onPress={compareTop}
              />
            </View>
          ) : undefined
        }
      />
    );
  }

  return (
    <Screen title={title} showBack scroll={false}>
      <View style={styles.flex}>
        <View style={styles.pad}>{chips}</View>
        {body}
      </View>
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: spacing.lg, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  separator: { height: spacing.md },
  footer: { paddingTop: spacing.lg },
});
