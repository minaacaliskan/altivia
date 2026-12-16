import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Skeleton } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { loadCatalog } from '@/lib/catalog';
import { setCatalog } from '@/lib/products';
import { isSupabaseConfigured } from '@/lib/supabase';
import { categories, products } from '@/mocks/products';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/theme';

/**
 * Katalog yüklenene kadar iskelet gösterir (boş ekran yok); en fazla ~5 sn bekler.
 * Supabase tanımlı değilse ya da ulaşılamazsa demo veriyle devam eder ve bunu söyler.
 */
export function CatalogGate({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [ready, setReady] = useState(!isSupabaseConfigured);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    loadCatalog()
      .then((loaded) => {
        if (!cancelled) setCatalog({ ...loaded, source: 'supabase' });
      })
      .catch(() => {
        if (cancelled) return;
        setCatalog({ categories, products, source: 'demo' });
        showToast('Sunucuya ulaşılamadı. Demo veri gösteriliyor.');
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  if (ready) return <>{children}</>;
  return (
    <View
      style={[styles.wrap, { backgroundColor: colors.bg, paddingTop: insets.top + spacing.xl }]}
      accessibilityLabel="Yükleniyor"
    >
      <Skeleton height={32} width="60%" />
      <Skeleton height={96} />
      <Skeleton height={96} />
      <Skeleton height={96} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: spacing.lg, gap: spacing.lg },
});
