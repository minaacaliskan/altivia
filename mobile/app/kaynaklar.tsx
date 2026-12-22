import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Badge, DemoBadge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { openStoreLink } from '@/lib/links';
import { useIsOnline } from '@/lib/network';
import { getCatalogSource } from '@/lib/products';
import { formatDateTime, loadDataSources, sourceTypeLabel, type DataSource } from '@/lib/sources';
import { spacing } from '@/theme/theme';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; sources: DataSource[] };

/** Bir kaynağın son durumu: renk + metin (renk tek başına anlam taşımaz). */
function StatusBadge({ source }: { source: DataSource }) {
  if (source.isDemo) return <DemoBadge />;
  if (source.lastStatus === 'error')
    return (
      <Badge label="Son güncelleme başarısız" tone="old" spokenLabel="Son güncelleme başarısız" />
    );
  if (source.staleCount > 0 && source.staleCount === source.offerCount)
    return <Badge label="Fiyatlar eski" tone="old" />;
  if (source.lastStatus === 'partial') return <Badge label="Kısmen güncellendi" tone="old" />;
  return <Badge label="Güncel" tone="live" />;
}

const SourceCard = ({
  source,
  onTerms,
}: {
  source: DataSource;
  onTerms: (url: string) => void;
}) => {
  const checked = formatDateTime(source.lastCheckedAt);
  const run = formatDateTime(source.lastRunAt);
  const summary = [
    source.name,
    sourceTypeLabel(source.type),
    `${source.offerCount} fiyat`,
    checked ? `en yeni fiyat ${checked}` : 'henüz fiyat yok',
    source.staleCount ? `${source.staleCount} eski fiyat` : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Card>
      <View style={styles.head} accessible accessibilityLabel={summary}>
        <View style={styles.flex}>
          <Text variant="title">{source.name}</Text>
          <Text variant="caption" color="textMuted">
            {sourceTypeLabel(source.type)} · {source.domain}
          </Text>
        </View>
        <StatusBadge source={source} />
      </View>
      <Text variant="bodySmall">
        {source.offerCount} fiyat · en yeni: {checked ?? 'henüz yok'}
      </Text>
      {run ? (
        <Text variant="caption" color="textMuted">
          Son güncelleme turu: {run}
        </Text>
      ) : null}
      {source.staleCount > 0 ? (
        <Text variant="caption" color="warning">
          {source.staleCount} fiyat güncel olmayabilir (gri gösterilir).
        </Text>
      ) : null}
      {source.termsUrl ? (
        <Button
          label={`Kullanım şartları${source.termsCheckedOn ? ` · ${source.termsCheckedOn} kontrol edildi` : ''}`}
          variant="ghost"
          onPress={() => onTerms(source.termsUrl as string)}
          accessibilityHint="Kaynağın kullanım şartlarını açar"
        />
      ) : null}
    </Card>
  );
};

/** Ayarlar → Veri kaynakları: fiyatlar nereden geliyor ve en son ne zaman güncellendi (Faz 8). */
export default function DataSourcesScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const online = useIsOnline();
  const { showToast } = useToast();
  const local = getCatalogSource() !== 'supabase';

  // `attempt` artınca liste yeniden yüklenir ("Tekrar dene"). Durum yalnızca sonuç gelince (asenkron) yazılır.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    loadDataSources()
      .then((sources) => !cancelled && setState({ kind: 'ready', sources }))
      .catch(() => !cancelled && setState({ kind: 'error' }));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const load = useCallback(() => {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  const onTerms = useCallback(
    async (url: string) => {
      if (!(await openStoreLink(url))) showToast('Bağlantı açılamadı');
    },
    [showToast],
  );

  const live = state.kind === 'ready' ? state.sources.filter((s) => !s.isDemo) : [];
  const demo = state.kind === 'ready' ? state.sources.filter((s) => s.isDemo) : [];

  return (
    <Screen title="Veri kaynakları" showBack>
      <Card>
        <Text variant="bodySmall">
          ALTIVIA fiyatları izinli kaynaklardan (resmî API, satış ortaklığı, izinli ürün akışı) alır
          ya da bir kişi mağazanın sayfasında görüp elle yazar. Sitelerden otomatik veri toplanmaz.
        </Text>
        <View style={styles.legend}>
          <Badge label="Güncel" tone="live" />
          <Badge label="Eski fiyat" tone="old" />
          <DemoBadge />
        </View>
        <Text variant="caption" color="textMuted">
          Güncel: yakın zamanda kontrol edildi · Eski: bir süredir kontrol edilmedi · Demo: uydurma,
          gerçek fiyat değil.
        </Text>
      </Card>

      {state.kind === 'loading' ? (
        <View style={styles.list} accessibilityLabel="Veri kaynakları yükleniyor">
          <Skeleton height={110} />
          <Skeleton height={110} />
        </View>
      ) : null}

      {state.kind === 'error' ? (
        <EmptyState
          icon={online ? 'warning' : 'offline'}
          tone={online ? 'danger' : 'warning'}
          title={online ? 'Kaynaklar yüklenemedi' : 'Çevrimdışısın'}
          message={
            online
              ? 'Sunucuya ulaşılamadı. Biraz sonra tekrar dene.'
              : 'İnternete bağlanınca kaynak listesi yüklenir.'
          }
          actionLabel="Tekrar dene"
          onAction={load}
        />
      ) : null}

      {state.kind === 'ready' ? (
        <>
          <Text variant="title" accessibilityRole="header">
            Mağazalar
          </Text>
          {live.length === 0 ? (
            <Card>
              <Text variant="bodySmall">Henüz izinli canlı kaynak bağlı değil.</Text>
              <Text variant="caption" color="textMuted">
                Türkiye’deki mağazaların ürün/fiyat verisi için kullanılabilir izinli bir akış
                bulunamadı; bu yüzden uygulama şimdilik demo veriyle çalışıyor. Demo fiyatlar her
                yerde “Demo veri” rozetiyle gösterilir.
              </Text>
            </Card>
          ) : (
            live.map((s) => <SourceCard key={s.id} source={s} onTerms={onTerms} />)
          )}

          {demo.length > 0 ? (
            <>
              <Text variant="title" accessibilityRole="header">
                Demo satıcılar
              </Text>
              {local ? (
                <Text variant="caption" color="textMuted">
                  Sunucuya bağlı değilsin; liste cihazdaki demo katalogdan.
                </Text>
              ) : null}
              {demo.map((s) => (
                <SourceCard key={s.id} source={s} onTerms={onTerms} />
              ))}
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  list: { gap: spacing.md },
});
