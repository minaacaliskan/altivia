import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import {
  EMPTY_SNAPSHOT,
  enqueue,
  loadSnapshot,
  saveSnapshot,
  type FavoriteMeta,
  type LocalSnapshot,
  type PendingOp,
} from '@/lib/localStore';
import { isOffline, useIsOnline } from '@/lib/network';
import { getCatalogSource, getProduct, lowestOffer } from '@/lib/products';
import { supabase } from '@/lib/supabase';

// Favoriler ve alarmlar (Faz 9):
// - Her değişiklik önce ekranda ve cihazdaki önbellekte (AsyncStorage) yapılır → anında görünür, çevrimdışı da çalışır.
// - Giriş yapılmışsa Supabase'e (RLS'li tablolara) yazılır. İnternet yoksa değişiklik kuyruğa girer,
//   bağlantı gelince sırayla gönderilir.
// - Misafirin favorileri yalnızca bu cihazda durur. Karşılaştırma listesi her zaman geçicidir.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_COMPARE = 3;

type WriteResult = 'ok' | 'network' | 'error';

type AppStateValue = {
  favoriteIds: string[];
  /** Ürün id → favori bilgisi (eklenme fiyatı, hangi ürünün yerine seçildi). */
  favorites: Record<string, FavoriteMeta>;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => boolean;
  /** Ürünü, incelenen başka bir ürünün alternatifi olarak seçer (favoriye ekler). Tasarruf raporuna girer. */
  chooseAlternative: (id: string, referenceId: string) => void;
  /** Ürün id → hedef fiyat (TL) */
  alarms: Record<string, number>;
  setAlarm: (id: string, targetPrice: number | null) => void;
  /** Sunucuya henüz gönderilemeyen değişiklik sayısı (çevrimdışı). */
  pendingCount: number;
  compareIds: string[];
  /** categoryId verilmezse katalogdan bulunur. Farklı kategori eklenmez ('other-category'). */
  toggleCompare: (
    id: string,
    categoryId?: string,
  ) => 'added' | 'removed' | 'full' | 'other-category';
  /** Aynı kategoriden en fazla MAX_COMPARE ürün alır (ilk ürünün kategorisi esas). */
  setCompareIds: (ids: string[]) => void;
  /** Karşılaştırma listesindeki ürünlerin kategorisi; liste boşsa undefined. */
  compareCategoryId: string | undefined;
};

const AppStateContext = createContext<AppStateValue | null>(null);

/** Cihazdaki katalogdan ürünün şu anki en düşük fiyatı (misafir/çevrimdışı için). */
function catalogPrice(id: string): number | undefined {
  const p = getProduct(id);
  return p ? lowestOffer(p).price : undefined;
}

function isNetworkError(error: { message?: string } | null): boolean {
  return /network|fetch|timed? ?out|zaman aşımı/i.test(error?.message ?? '');
}

const num = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LocalSnapshot>(EMPTY_SNAPSHOT);
  const [hydratedScope, setHydratedScope] = useState<string | null>(null);
  const [compareItems, setCompareItems] = useState<{ id: string; categoryId?: string }[]>([]);
  const compareIds = useMemo(() => compareItems.map((i) => i.id), [compareItems]);
  const compareCategoryId = compareItems[0]?.categoryId;
  const { user } = useAuth();
  const { showToast } = useToast();
  const online = useIsOnline();
  const userId = user?.id ?? null;
  const scope = userId ?? 'guest';
  const syncOn = Boolean(supabase && userId && getCatalogSource() === 'supabase');
  const flushing = useRef(false);
  // Kuyruk işlenirken en güncel veriyi okumak için (state kapanışı eski kalmasın).
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // ----------------------------------------------------------- sunucu yazma
  const writeOp = useCallback(
    async (op: PendingOp): Promise<WriteResult> => {
      if (!supabase || !userId) return 'error';
      const db = supabase;
      if (op.kind === 'fav-add') {
        const ins = await db
          .from('favorites')
          .insert({
            user_id: userId,
            product_id: op.id,
            reference_product_id: op.referenceId ?? null,
          })
          .select('price_at_save,reference_price_at_save')
          .single();
        let row = ins.data;
        let error = ins.error;
        if (error?.code === '23505') {
          // Zaten favoride: yalnızca "hangi ürünün yerine seçildi" bilgisini güncelle.
          if (!op.referenceId) return 'ok';
          const upd = await db
            .from('favorites')
            .update({ reference_product_id: op.referenceId })
            .eq('user_id', userId)
            .eq('product_id', op.id)
            .select('price_at_save,reference_price_at_save')
            .single();
          row = upd.data;
          error = upd.error;
        }
        if (error) return isNetworkError(error) ? 'network' : 'error';
        if (row) {
          // Fiyatları veritabanı yazar (istemci uyduramaz); dönen gerçek değerleri ekranda kullan.
          setData((prev) =>
            prev.favorites[op.id]
              ? {
                  ...prev,
                  favorites: {
                    ...prev.favorites,
                    [op.id]: {
                      ...prev.favorites[op.id],
                      priceAtSave: num(row.price_at_save) ?? prev.favorites[op.id].priceAtSave,
                      referencePriceAtSave:
                        num(row.reference_price_at_save) ??
                        prev.favorites[op.id].referencePriceAtSave,
                    },
                  },
                }
              : prev,
          );
        }
        return 'ok';
      }
      if (op.kind === 'fav-remove') {
        const [a, b] = await Promise.all([
          db.from('favorites').delete().eq('user_id', userId).eq('product_id', op.id),
          db.from('price_alerts').delete().eq('user_id', userId).eq('product_id', op.id),
        ]);
        const error = a.error ?? b.error;
        if (error) return isNetworkError(error) ? 'network' : 'error';
        return 'ok';
      }
      const { error } =
        op.kind === 'alarm-remove'
          ? await db.from('price_alerts').delete().eq('user_id', userId).eq('product_id', op.id)
          : await db
              .from('price_alerts')
              .upsert(
                { user_id: userId, product_id: op.id, target_price: op.target, is_active: true },
                { onConflict: 'user_id,product_id' },
              );
      if (error) return isNetworkError(error) ? 'network' : 'error';
      return 'ok';
    },
    [userId],
  );

  // ----------------------------------------------------------- sunucudan okuma
  const loadUserData = useCallback(async () => {
    if (!supabase || !userId) return;
    const [fav, alerts] = await Promise.all([
      supabase
        .from('favorites')
        .select('product_id,price_at_save,reference_product_id,reference_price_at_save,created_at')
        .order('created_at'),
      supabase.from('price_alerts').select('product_id,target_price').eq('is_active', true),
    ]);
    if (fav.error || alerts.error) return; // çevrimdışı: önbellekteki veri ekranda kalır
    setData((prev) => {
      const favorites: Record<string, FavoriteMeta> = {};
      for (const r of fav.data ?? []) {
        favorites[r.product_id as string] = {
          priceAtSave: num(r.price_at_save),
          referenceId: (r.reference_product_id as string | null) ?? undefined,
          referencePriceAtSave: num(r.reference_price_at_save),
          savedAt: r.created_at as string,
        };
      }
      return {
        ...prev,
        order: (fav.data ?? []).map((r) => r.product_id as string),
        favorites,
        alarms: Object.fromEntries(
          (alerts.data ?? []).map((r) => [r.product_id as string, Number(r.target_price)]),
        ),
      };
    });
  }, [userId]);

  /** Bekleyen değişiklikleri sırayla gönderir; ağ hatasında durur (sonra tekrar denenir). */
  const flushPending = useCallback(async () => {
    if (!syncOn || flushing.current) return;
    flushing.current = true;
    let dropped = 0;
    try {
      while (dataRef.current.pending.length) {
        const op = dataRef.current.pending[0];
        const res = await writeOp(op);
        if (res === 'network') return;
        if (res === 'error') dropped++;
        setData((prev) => ({ ...prev, pending: prev.pending.slice(1) }));
        dataRef.current = { ...dataRef.current, pending: dataRef.current.pending.slice(1) };
      }
    } finally {
      flushing.current = false;
    }
    if (dropped) showToast(`${dropped} değişiklik kaydedilemedi; ürün artık mevcut olmayabilir.`);
    await loadUserData();
  }, [syncOn, writeOp, loadUserData, showToast]);

  // ----------------------------------------------------------- açılış / hesap değişimi
  useEffect(() => {
    let cancelled = false;
    // hydratedScope eski hesabı gösterdiği sürece bu hesabın önbelleği "yüklenmedi" sayılır.
    void loadSnapshot(scope).then((snap) => {
      if (cancelled) return;
      setData(snap);
      dataRef.current = snap;
      setHydratedScope(scope);
    });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  // Önbellek yüklendikten sonra: bekleyenleri gönder, sonra sunucudaki güncel durumu al.
  useEffect(() => {
    if (hydratedScope !== scope || !syncOn) return;
    void flushPending();
    // flushPending bitince loadUserData'yı kendisi çağırır
  }, [hydratedScope, scope, syncOn, flushPending]);

  // Bağlantı geri gelince bekleyenleri gönder.
  useEffect(() => {
    if (online && hydratedScope === scope && syncOn && data.pending.length) void flushPending();
  }, [online, hydratedScope, scope, syncOn, data.pending.length, flushPending]);

  // Her değişiklik cihazdaki önbelleğe yazılır (yalnızca doğru hesabın önbelleği yüklendikten sonra).
  useEffect(() => {
    if (hydratedScope === scope) void saveSnapshot(scope, data);
  }, [data, hydratedScope, scope]);

  // ----------------------------------------------------------- değişiklik gönderme
  const saveFailed = useCallback(() => {
    showToast('Kaydedilemedi. İnternetini kontrol edip tekrar dene.');
    void loadUserData(); // ekranı sunucudaki gerçek duruma geri döndür
  }, [showToast, loadUserData]);

  const send = useCallback(
    (op: PendingOp) => {
      if (!syncOn || !UUID.test(op.id)) return; // misafir / demo katalog: yalnızca cihazda
      const queue = () => {
        setData((prev) => ({ ...prev, pending: enqueue(prev.pending, op) }));
        showToast('Çevrimdışısın: değişiklik bu cihazda saklandı, bağlantı gelince kaydedilecek.');
      };
      void (async () => {
        if (dataRef.current.pending.length || (await isOffline())) return queue(); // sıra korunur
        const res = await writeOp(op);
        if (res === 'network') queue();
        else if (res === 'error') saveFailed();
      })();
    },
    [syncOn, writeOp, saveFailed, showToast],
  );

  const favoriteIds = data.order;
  const isFavorite = useCallback((id: string) => id in data.favorites, [data.favorites]);

  /** true: favoriye eklendi, false: favoriden çıkarıldı */
  const toggleFavorite = useCallback(
    (id: string) => {
      const adding = !(id in dataRef.current.favorites);
      // Hızlı çift dokunuşta ikinci dokunuş doğru durumu görsün diye kopyayı hemen güncelle.
      const { [id]: _prevMeta, ...without } = dataRef.current.favorites;
      dataRef.current = {
        ...dataRef.current,
        favorites: adding ? { ...without, [id]: { savedAt: new Date().toISOString() } } : without,
      };
      setData((prev) => {
        if (adding) {
          if (prev.favorites[id]) return prev; // zaten eklenmiş: çift kayıt yok
          return {
            ...prev,
            order: [...prev.order, id],
            favorites: {
              ...prev.favorites,
              [id]: { priceAtSave: catalogPrice(id), savedAt: new Date().toISOString() },
            },
          };
        }
        const { [id]: _f, ...favorites } = prev.favorites;
        const { [id]: _a, ...alarms } = prev.alarms;
        return { ...prev, order: prev.order.filter((x) => x !== id), favorites, alarms };
      });
      send(adding ? { kind: 'fav-add', id } : { kind: 'fav-remove', id });
      return adding;
    },
    [send],
  );

  const chooseAlternative = useCallback(
    (id: string, referenceId: string) => {
      if (id === referenceId) return;
      setData((prev) => {
        const existing = prev.favorites[id];
        return {
          ...prev,
          order: existing ? prev.order : [...prev.order, id],
          favorites: {
            ...prev.favorites,
            [id]: {
              priceAtSave: existing?.priceAtSave ?? catalogPrice(id),
              savedAt: existing?.savedAt ?? new Date().toISOString(),
              referenceId,
              referencePriceAtSave: catalogPrice(referenceId),
            },
          },
        };
      });
      send({ kind: 'fav-add', id, referenceId });
    },
    [send],
  );

  const setAlarm = useCallback(
    (id: string, targetPrice: number | null) => {
      setData((prev) => {
        if (targetPrice === null) {
          const { [id]: _removed, ...alarms } = prev.alarms;
          return { ...prev, alarms };
        }
        return { ...prev, alarms: { ...prev.alarms, [id]: targetPrice } };
      });
      send(
        targetPrice === null
          ? { kind: 'alarm-remove', id }
          : { kind: 'alarm-set', id, target: targetPrice },
      );
    },
    [send],
  );

  // ----------------------------------------------------------- karşılaştırma (geçici)
  const toggleCompare = useCallback(
    (id: string, categoryId?: string): 'added' | 'removed' | 'full' | 'other-category' => {
      if (compareItems.some((i) => i.id === id)) {
        setCompareItems((prev) => prev.filter((x) => x.id !== id));
        return 'removed';
      }
      if (compareItems.length >= MAX_COMPARE) return 'full';
      const category = categoryId ?? getProduct(id)?.categoryId;
      // Farklı kategorilerdeki ürünler (telefon ↔ laptop) anlamlı karşılaştırılamaz.
      if (compareItems.length > 0 && category !== compareItems[0].categoryId)
        return 'other-category';
      setCompareItems((prev) => [...prev, { id, categoryId: category }]);
      return 'added';
    },
    [compareItems],
  );

  const setCompareIds = useCallback((ids: string[]) => {
    const items = ids.map((id) => ({ id, categoryId: getProduct(id)?.categoryId }));
    const first = items[0]?.categoryId;
    setCompareItems(items.filter((i) => i.categoryId === first).slice(0, MAX_COMPARE));
  }, []);

  const value = useMemo<AppStateValue>(
    () => ({
      favoriteIds,
      favorites: data.favorites,
      isFavorite,
      toggleFavorite,
      chooseAlternative,
      alarms: data.alarms,
      setAlarm,
      pendingCount: data.pending.length,
      compareIds,
      toggleCompare,
      setCompareIds,
      compareCategoryId,
    }),
    [
      favoriteIds,
      data.favorites,
      data.alarms,
      data.pending.length,
      isFavorite,
      toggleFavorite,
      chooseAlternative,
      setAlarm,
      compareIds,
      toggleCompare,
      setCompareIds,
      compareCategoryId,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState, AppStateProvider içinde kullanılmalı.');
  return ctx;
}
