import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CompareBar } from '@/components/CompareBar';
import { EmptyState } from '@/components/EmptyState';
import { FilterSheet, type Filters } from '@/components/FilterSheet';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { SearchResultCard } from '@/components/SearchResultCard';
import { Skeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { MAX_COMPARE, useAppState } from '@/lib/AppState';
import { formatPrice } from '@/lib/format';
import { getCategories } from '@/lib/products';
import {
  listBrands,
  MAX_QUERY_LENGTH,
  searchProducts,
  type SearchParams,
  type SearchResult,
} from '@/lib/search';
import { useDebounce } from '@/lib/useDebounce';
import type { CategoryId } from '@/mocks/products';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing } from '@/theme/theme';
import { useIsOnline } from '@/lib/network';

type Status = 'loading' | 'ready' | 'error';

const DEFAULT_FILTERS: Filters = { sort: 'price_asc' };
const EMPTY_ITEMS: SearchResult[] = [];

export default function SearchScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { compareIds, toggleCompare } = useAppState();
  const isOnline = useIsOnline();
  const categories = getCategories();

  const [text, setText] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId | undefined>();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [brands, setBrands] = useState<string[]>([]);

  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);

  // Yazarken her tuşta değil, 300 ms sakinleşince arama yapılır.
  const debouncedText = useDebounce(text, 300);

  const params = useMemo<SearchParams>(
    () => ({
      query: debouncedText,
      categoryId,
      brand: filters.brand,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      sort: filters.sort,
    }),
    [debouncedText, categoryId, filters],
  );

  // Her aramanın bir anahtarı vardır; sonuç hangi aramaya aitse anahtarı da taşır.
  // Anahtar eşleşmiyorsa "yükleniyor" demektir; geç gelen eski cevap yeni sonucun üstüne yazılmaz.
  const searchKey = useMemo(() => JSON.stringify([params, attempt]), [params, attempt]);
  const [result, setResult] = useState<{
    key: string;
    items: SearchResult[];
    hasMore: boolean;
    page: number;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    searchProducts(params, 1)
      .then((r) => {
        if (!cancelled)
          setResult({ key: searchKey, items: r.items, hasMore: r.hasMore, page: 1, failed: false });
      })
      .catch(() => {
        if (!cancelled)
          setResult({ key: searchKey, items: [], hasMore: false, page: 1, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [params, searchKey]);

  const current = result && result.key === searchKey ? result : null;
  const status: Status = !current ? 'loading' : current.failed ? 'error' : 'ready';
  const items = current?.items ?? EMPTY_ITEMS;
  const hasMore = current?.hasMore ?? false;

  // Seçili kategorinin markaları (filtre penceresi için).
  useEffect(() => {
    let cancelled = false;
    listBrands(categoryId)
      .then((list) => !cancelled && setBrands(list))
      .catch(() => !cancelled && setBrands([]));
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  // Kategori değişince eski kategoriye ait marka seçimi geçersiz olur.
  const selectCategory = (next: CategoryId | undefined) => {
    setCategoryId(next);
    setFilters((f) => ({ ...f, brand: undefined }));
  };

  const loadMore = async () => {
    if (!current || current.failed || !current.hasMore || loadingMore) return;
    const key = current.key;
    const page = current.page + 1;
    setLoadingMore(true);
    setMoreFailed(false);
    try {
      const next = await searchProducts(params, page);
      // Arada yeni bir arama başladıysa bu sayfa artık işe yaramaz.
      setResult((prev) =>
        prev && prev.key === key
          ? { ...prev, items: [...prev.items, ...next.items], hasMore: next.hasMore, page }
          : prev,
      );
    } catch {
      setMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const openProduct = useCallback(
    (id: string) => router.push({ pathname: '/urun/[id]', params: { id } }),
    [router],
  );

  const onToggleCompare = useCallback(
    (id: string) => {
      const item = items.find((i) => i.id === id);
      const result = toggleCompare(id, item?.categoryId);
      if (result === 'full') showToast(`En fazla ${MAX_COMPARE} ürün karşılaştırılabilir`);
      else if (result === 'other-category')
        showToast('Yalnızca aynı kategorideki ürünler karşılaştırılır');
      else showToast(result === 'added' ? 'Karşılaştırmaya eklendi' : 'Karşılaştırmadan çıkarıldı');
    },
    [items, toggleCompare, showToast],
  );

  const renderItem = useCallback(
    ({ item }: { item: SearchResult }) => (
      <SearchResultCard
        item={item}
        onPress={openProduct}
        inCompare={compareIds.includes(item.id)}
        onToggleCompare={onToggleCompare}
      />
    ),
    [openProduct, compareIds, onToggleCompare],
  );

  const activeFilterCount =
    (filters.brand ? 1 : 0) +
    (filters.minPrice !== undefined || filters.maxPrice !== undefined ? 1 : 0) +
    (filters.sort !== DEFAULT_FILTERS.sort ? 1 : 0);
  const hasAnyCriteria = activeFilterCount > 0 || !!categoryId || debouncedText.trim() !== '';

  const clearAll = () => {
    setText('');
    setCategoryId(undefined);
    setFilters(DEFAULT_FILTERS);
  };

  const priceSummary = [
    filters.minPrice !== undefined ? `en az ${formatPrice(filters.minPrice)}` : null,
    filters.maxPrice !== undefined ? `en çok ${formatPrice(filters.maxPrice)}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  let body;
  if (status === 'loading') {
    body = (
      <View
        style={styles.pad}
        accessibilityRole="progressbar"
        accessibilityLabel="Sonuçlar yükleniyor"
      >
        <Skeleton height={112} />
        <Skeleton height={112} />
        <Skeleton height={112} />
      </View>
    );
  } else if (status === 'error') {
    body = (
      <EmptyState
        icon="offline"
        tone={isOnline ? 'danger' : 'warning'}
        title={isOnline ? 'Arama yapılamadı' : 'Çevrimdışısın'}
        message={
          isOnline
            ? 'Sunucuya ulaşamadım. Biraz sonra tekrar dene.'
            : 'İnternete bağlı değilsin. Bağlantın gelince "Tekrar dene"ye bas.'
        }
        actionLabel="Tekrar dene"
        onAction={() => setAttempt((n) => n + 1)}
      />
    );
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon="search"
        title="Sonuç bulunamadı"
        message={
          hasAnyCriteria
            ? 'Daha az kelime yazmayı, fiyat aralığını genişletmeyi ya da filtreleri temizlemeyi dene. İstersen ne aradığını asistana anlat.'
            : 'Henüz katalogda ürün yok.'
        }
        actionLabel={hasAnyCriteria ? 'Filtreleri temizle' : undefined}
        onAction={hasAnyCriteria ? clearAll : undefined}
        secondaryLabel="Asistana sor"
        onSecondary={() => router.push('/asistan')}
      />
    );
  } else {
    body = (
      <FlatList
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.6}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footer} accessibilityLabel="Daha fazla ürün yükleniyor">
              <Skeleton height={112} />
            </View>
          ) : moreFailed ? (
            <View style={styles.footer}>
              <Text color="textMuted" variant="bodySmall">
                Devamı yüklenemedi.
              </Text>
              <Button label="Tekrar dene" variant="ghost" onPress={() => void loadMore()} />
            </View>
          ) : !hasMore ? (
            <Text variant="caption" color="textMuted" style={styles.end}>
              Hepsi bu kadar.
            </Text>
          ) : undefined
        }
      />
    );
  }

  return (
    <Screen title="Ürün ara" showBack scroll={false}>
      <View style={styles.flex}>
        <View style={styles.pad}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.surface2, borderColor: colors.textMuted },
            ]}
          >
            <Icon name="search" size={22} color="textMuted" />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Ürün adı ya da marka"
              placeholderTextColor={colors.textMuted}
              maxLength={MAX_QUERY_LENGTH}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              accessibilityLabel="Ürün ara"
              accessibilityHint="Yazdıkça sonuçlar güncellenir"
              style={[styles.input, { color: colors.text }]}
            />
            {text ? (
              <Pressable
                onPress={() => setText('')}
                accessibilityRole="button"
                accessibilityLabel="Aramayı temizle"
                style={styles.clear}
              >
                <Text color="textMuted">✕</Text>
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            keyboardShouldPersistTaps="handled"
          >
            <Chip label="Tümü" selected={!categoryId} onPress={() => selectCategory(undefined)} />
            {categories.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={categoryId === c.id}
                onPress={() => selectCategory(categoryId === c.id ? undefined : c.id)}
              />
            ))}
          </ScrollView>

          <View style={styles.filterRow}>
            <Button
              label={
                activeFilterCount > 0
                  ? `Filtrele ve sırala (${activeFilterCount})`
                  : 'Filtrele ve sırala'
              }
              variant="ghost"
              onPress={() => setFilterOpen(true)}
            />
          </View>
          {priceSummary || filters.brand ? (
            <Text variant="caption" color="textMuted">
              {[filters.brand, priceSummary].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>

        {body}
        <CompareBar />
      </View>

      <FilterSheet
        visible={filterOpen}
        filters={filters}
        brands={brands}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setFilterOpen(false);
        }}
      />
    </Screen>
  );
}

const keyExtractor = (item: SearchResult) => item.id;

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: spacing.lg, gap: spacing.md },
  searchBox: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  input: { flex: 1, minHeight: minTouch, fontSize: 16 },
  clear: {
    minWidth: minTouch,
    minHeight: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { gap: spacing.sm },
  filterRow: { flexDirection: 'row' },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  separator: { height: spacing.md },
  footer: { paddingTop: spacing.md, gap: spacing.sm },
  end: { textAlign: 'center', paddingTop: spacing.lg },
});
