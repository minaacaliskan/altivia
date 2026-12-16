import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

// Geçici (bellekte tutulan) durum: uygulama kapanınca sıfırlanır.
// Faz 4'te favoriler ve alarmlar Supabase'e (RLS'li tablolara) taşınacak.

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
      return adding;
    },
    [favoriteIds],
  );

  const setAlarm = useCallback((id: string, targetPrice: number | null) => {
    setAlarms((prev) => {
      if (targetPrice === null) {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [id]: targetPrice };
    });
  }, []);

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
