import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { getCatalogSource } from '@/lib/products';
import { supabase } from '@/lib/supabase';

// Giriş yapılmışsa favoriler ve alarmlar Supabase'e (RLS'li tablolara) yazılır;
// misafirde bellekte tutulur ve uygulama kapanınca sıfırlanır. Karşılaştırma listesi her zaman geçicidir.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_COMPARE = 3;

type AppStateValue = {
  favoriteIds: string[];
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => boolean;
  /** Ürün id → hedef fiyat (TL) */
  alarms: Record<string, number>;
  setAlarm: (id: string, targetPrice: number | null) => void;
  compareIds: string[];
  toggleCompare: (id: string) => 'added' | 'removed' | 'full';
  setCompareIds: (ids: string[]) => void;
};

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [alarms, setAlarms] = useState<Record<string, number>>({});
  const [compareIds, setCompareIdsState] = useState<string[]>([]);
  const { user } = useAuth();
  const { showToast } = useToast();
  const userId = user?.id ?? null;
  const syncOn = Boolean(supabase && userId && getCatalogSource() === 'supabase');

  const loadUserData = useCallback(async () => {
    if (!supabase || !userId) return;
    const [fav, alerts] = await Promise.all([
      supabase.from('favorites').select('product_id').order('created_at'),
      supabase.from('price_alerts').select('product_id,target_price').eq('is_active', true),
    ]);
    if (fav.data) setFavoriteIds(fav.data.map((r) => r.product_id as string));
    if (alerts.data) {
      setAlarms(
        Object.fromEntries(
          alerts.data.map((r) => [r.product_id as string, Number(r.target_price)]),
        ),
      );
    }
  }, [userId]);

  // Giriş yapılınca kendi verilerini getir; çıkış yapılınca ekrandan temizle.
  useEffect(() => {
    if (!userId) {
      setFavoriteIds([]);
      setAlarms({});
      return;
    }
    if (syncOn) void loadUserData();
  }, [userId, syncOn, loadUserData]);

  const saveFailed = useCallback(() => {
    showToast('Kaydedilemedi. İnternetini kontrol edip tekrar dene.');
    void loadUserData(); // ekranı sunucudaki gerçek duruma geri döndür
  }, [showToast, loadUserData]);

  const isFavorite = useCallback((id: string) => favoriteIds.includes(id), [favoriteIds]);

  /** true: favoriye eklendi, false: favoriden çıkarıldı */
  const toggleFavorite = useCallback(
    (id: string) => {
      const adding = !favoriteIds.includes(id);
      setFavoriteIds((prev) => (adding ? [...prev, id] : prev.filter((x) => x !== id)));
      if (!adding) {
        setAlarms((prev) => {
          const { [id]: _removed, ...rest } = prev;
          return rest;
        });
      }
      if (syncOn && supabase && userId && UUID.test(id)) {
        const write = adding
          ? supabase.from('favorites').insert({ user_id: userId, product_id: id })
          : supabase.from('favorites').delete().eq('user_id', userId).eq('product_id', id);
        write.then(({ error }) => {
          if (error && error.code !== '23505') saveFailed();
        });
        if (!adding) {
          supabase
            .from('price_alerts')
            .delete()
            .eq('user_id', userId)
            .eq('product_id', id)
            .then(({ error }) => {
              if (error) saveFailed();
            });
        }
      }
      return adding;
    },
    [favoriteIds, syncOn, userId, saveFailed],
  );

  const setAlarm = useCallback(
    (id: string, targetPrice: number | null) => {
      setAlarms((prev) => {
        if (targetPrice === null) {
          const { [id]: _removed, ...rest } = prev;
          return rest;
        }
        return { ...prev, [id]: targetPrice };
      });
      if (syncOn && supabase && userId && UUID.test(id)) {
        const write =
          targetPrice === null
            ? supabase.from('price_alerts').delete().eq('user_id', userId).eq('product_id', id)
            : supabase
                .from('price_alerts')
                .upsert(
                  { user_id: userId, product_id: id, target_price: targetPrice, is_active: true },
                  { onConflict: 'user_id,product_id' },
                );
        write.then(({ error }) => {
          if (error) saveFailed();
        });
      }
    },
    [syncOn, userId, saveFailed],
  );

  const toggleCompare = useCallback(
    (id: string): 'added' | 'removed' | 'full' => {
      if (compareIds.includes(id)) {
        setCompareIdsState((prev) => prev.filter((x) => x !== id));
        return 'removed';
      }
      if (compareIds.length >= MAX_COMPARE) return 'full';
      setCompareIdsState((prev) => [...prev, id]);
      return 'added';
    },
    [compareIds],
  );

  const setCompareIds = useCallback(
    (ids: string[]) => setCompareIdsState(ids.slice(0, MAX_COMPARE)),
    [],
  );

  const value = useMemo<AppStateValue>(
    () => ({
      favoriteIds,
      isFavorite,
      toggleFavorite,
      alarms,
      setAlarm,
      compareIds,
      toggleCompare,
      setCompareIds,
    }),
    [
      favoriteIds,
      isFavorite,
      toggleFavorite,
      alarms,
      setAlarm,
      compareIds,
      toggleCompare,
      setCompareIds,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState, AppStateProvider içinde kullanılmalı.');
  return ctx;
}
