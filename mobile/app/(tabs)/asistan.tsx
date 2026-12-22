import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CriteriaCard } from '@/components/CriteriaCard';
import { Icon } from '@/components/Icon';
import { RecommendationCard } from '@/components/RecommendationCard';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { TypingIndicator } from '@/components/TypingIndicator';
import { useAppState } from '@/lib/AppState';
import { isFailure, MAX_MESSAGE_LENGTH, type AnalyzeFailure, type Parsed } from '@/lib/analyze';
import { formatPrice } from '@/lib/format';
import { filterProducts, getProduct } from '@/lib/products';
import { recommendParsed, recommendText, type RecommendResult } from '@/lib/recommend';
import { greetingFor } from '@/lib/suggestions';
import type { CategoryId } from '@/mocks/products';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing, withAlpha } from '@/theme/theme';

type Message =
  | { id: string; role: 'user'; text: string }
  | {
      id: string;
      role: 'assistant';
      text: string;
      result?: RecommendResult;
      /** Ölçütler düzeltilince öneriler yeniden yükleniyor. */
      refreshing?: boolean;
      refreshError?: string;
    }
  | { id: string; role: 'error'; failure: AnalyzeFailure; retryText: string }
  | { id: string; role: 'thinking' };

/** "daha ucuz olsun" gibi kısa devam mesajları önceki ölçütlerle birlikte çözümlenir. */
const FOLLOW_UP = /^\s*(daha|biraz|bütçeyi|bütçe)\b/i;

const examples: { category: CategoryId; text: string }[] = [
  { category: 'laptop', text: 'Ders ve yazılım için 55.000 TL altı laptop' },
  { category: 'kulaklik', text: 'Koşu için 3.000 TL altı kablosuz kulaklık' },
  { category: 'telefon', text: 'Üniversite için 25.000 TL altı telefon' },
  { category: 'telefon', text: 'iPhone 16 yerine daha ucuz ne alabilirim?' },
];

export default function AssistantScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { ornek } = useLocalSearchParams<{ ornek?: string }>();

  // Selam telefonun saatine göre: "Günaydın! ☀️", "İyi akşamlar! 🌆"...
  const [messages, setMessages] = useState<Message[]>(() => [
    { id: 'greeting', role: 'assistant', text: greetingFor(new Date()) },
  ]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);
  const mounted = useRef(true);
  // Son anlaşılan ölçütler: soru cevaplanırken / devam mesajında sunucuya bağlam olarak gider.
  const lastResult = useRef<RecommendResult | null>(null);

  // Ana sayfadan örnek cümle ile gelindiyse yazı alanına koy (parametre değişince bir kez).
  const [seenExample, setSeenExample] = useState<string | undefined>();
  if (ornek !== seenExample) {
    setSeenExample(ornek);
    if (ornek) setDraft(ornek.slice(0, MAX_MESSAGE_LENGTH));
  }

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const send = useCallback(
    async (raw: string, options?: { withContext?: boolean }) => {
      const text = raw.trim();
      if (!text || busy) return; // aynı anda tek istek: çift dokunuşta tekrar gönderilmez
      const stamp = Date.now();
      const previous = lastResult.current;
      const useContext =
        previous !== null &&
        (options?.withContext === true || previous.clarification !== null || FOLLOW_UP.test(text));

      setDraft('');
      setBusy(true);
      setMessages((prev) => [
        ...prev.filter((m) => m.role !== 'error'),
        { id: `u-${stamp}`, role: 'user', text },
        { id: `t-${stamp}`, role: 'thinking' },
      ]);

      // Tek istek: sunucu isteği çözümler ve ölçütler tamsa önerileri de getirir (Faz 7).
      const outcome = await recommendText(text, useContext ? previous.parsed : null);
      if (!mounted.current) return;

      setBusy(false);
      setMessages((prev) => {
        const rest = prev.filter((m) => m.role !== 'thinking');
        if (isFailure(outcome)) {
          return [...rest, { id: `e-${stamp}`, role: 'error', failure: outcome, retryText: text }];
        }
        lastResult.current = outcome;
        return [...rest, { id: `a-${stamp}`, role: 'assistant', text: '', result: outcome }];
      });
    },
    [busy],
  );

  const openResults = useCallback(
    (parsed: Parsed) => {
      router.push({
        pathname: '/sonuclar',
        params: {
          ...(parsed.category ? { kategori: parsed.category } : {}),
          ...(parsed.budget_max ? { butce: String(parsed.budget_max) } : {}),
          ...(parsed.purposes.length ? { amac: parsed.purposes.join(', ') } : {}),
        },
      });
    },
    [router],
  );

  const editCriteria = useCallback(async (id: string, next: Parsed) => {
    // Kullanıcı düzeltince sunucunun sorusu geçersiz olur; ölçütleri kullanıcı belirler.
    const patch = (update: (m: Extract<Message, { role: 'assistant' }>) => Message) =>
      setMessages((prev) =>
        prev.map((m) => (m.id === id && m.role === 'assistant' && m.result ? update(m) : m)),
      );
    patch((m) => ({
      ...m,
      result: { ...m.result!, parsed: next, clarification: null },
      refreshing: true,
      refreshError: undefined,
    }));
    if (lastResult.current) {
      lastResult.current = { ...lastResult.current, parsed: next, clarification: null };
    }
    const outcome = await recommendParsed(next);
    if (!mounted.current) return;
    if (isFailure(outcome)) {
      patch((m) => ({ ...m, refreshing: false, refreshError: outcome.message }));
      return;
    }
    patch((m) => ({ ...m, refreshing: false, result: { ...outcome, reply: m.result!.reply } }));
    lastResult.current = outcome;
  }, []);

  const onlyGreeting = messages.length === 1;
  const latestAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;

  const renderItem = useCallback(
    ({ item }: { item: Message }) => {
      if (item.role === 'thinking') {
        return (
          <View style={styles.assistantWrap}>
            <TypingIndicator />
          </View>
        );
      }
      if (item.role === 'user') {
        return (
          <View style={[styles.bubble, styles.userBubble, { backgroundColor: colors.primary }]}>
            <Text color="onPrimary">{item.text}</Text>
          </View>
        );
      }
      if (item.role === 'error') {
        return (
          <View
            style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.danger }]}
            accessibilityLiveRegion="polite"
          >
            <Text>
              {item.failure.kind === 'offline' ? '≈ ' : '⚠ '}
              {item.failure.message}
            </Text>
            {item.failure.kind !== 'session' ? (
              <Button
                label="Tekrar dene"
                variant="ghost"
                disabled={busy}
                onPress={() => void send(item.retryText)}
              />
            ) : null}
          </View>
        );
      }
      const result = item.result;
      if (!result) {
        return (
          <View style={styles.assistantWrap}>
            <View
              style={[
                styles.bubble,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text>{item.text}</Text>
            </View>
          </View>
        );
      }
      const p = result.parsed;
      const matchCount = filterProducts({
        categoryId: p.category ?? undefined,
        maxBudget: p.budget_max ?? undefined,
      }).length;
      return (
        <View style={styles.assistantWrap}>
          <View
            style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <CriteriaCard
              parsed={p}
              clarification={result.clarification}
              reply={result.reply}
              source={result.source}
              matchCount={matchCount}
              showQuickReplies={item.id === latestAssistantId && !busy}
              onEdit={(next) => void editCriteria(item.id, next)}
              onAnswer={(option) => void send(option)}
              onQuickReply={(text) => void send(text, { withContext: true })}
              onShowResults={() => openResults(p)}
            />
          </View>
          <Recommendations
            result={result}
            refreshing={item.refreshing}
            refreshError={item.refreshError}
            onOpen={(productId) => router.push(`/urun/${productId}`)}
          />
        </View>
      );
    },
    [colors, openResults, editCriteria, send, busy, latestAssistantId, router],
  );

  return (
    <Screen title="Asistan" scroll={false} hasTabBar>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListFooterComponent={
            onlyGreeting ? (
              <View style={styles.examples}>
                <Text variant="bodySmall" color="textMuted">
                  Başlamak için birine dokun:
                </Text>
                {examples
                  .filter((e) => filterProducts({ categoryId: e.category }).length > 0)
                  .map((e) => (
                    <Chip key={e.text} label={e.text} onPress={() => void send(e.text)} />
                  ))}
              </View>
            ) : undefined
          }
        />

        <View
          style={[styles.inputBar, { borderTopColor: colors.border, backgroundColor: colors.bg }]}
        >
          <View style={styles.inputCol}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="Ne arıyorsun?"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Mesajın"
              multiline
              returnKeyType="send"
              blurOnSubmit
              onSubmitEditing={() => void send(draft)}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface2,
                  color: colors.text,
                  borderColor: colors.textMuted,
                },
              ]}
            />
            {draft.length > MAX_MESSAGE_LENGTH - 100 ? (
              <Text variant="caption" color="textMuted" accessibilityLiveRegion="polite">
                {draft.length} / {MAX_MESSAGE_LENGTH}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={() => void send(draft)}
            disabled={!draft.trim() || busy}
            accessibilityRole="button"
            accessibilityLabel="Gönder"
            accessibilityState={{ disabled: !draft.trim() || busy }}
            style={({ pressed }) => [
              styles.send,
              { backgroundColor: colors.primary },
              pressed && { backgroundColor: withAlpha(colors.primary, 0.8) },
              (!draft.trim() || busy) && { opacity: 0.45 },
            ]}
          >
            <Icon name="send" size={20} color="onPrimary" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

/** Öneri kartları (en fazla 5; kısa liste olduğu için sohbet satırının içinde çizilir). */
function Recommendations({
  result,
  refreshing,
  refreshError,
  onOpen,
}: {
  result: RecommendResult;
  refreshing?: boolean;
  refreshError?: string;
  onOpen: (productId: string) => void;
}) {
  const { favorites, chooseAlternative } = useAppState();
  const { showToast } = useToast();
  if (refreshing) {
    return (
      <View style={styles.recs} accessibilityLiveRegion="polite">
        <TypingIndicator />
        <Text variant="caption" color="textMuted">
          Öneriler yeni ölçütlerle güncelleniyor…
        </Text>
      </View>
    );
  }
  if (refreshError) {
    return (
      <Text variant="bodySmall" color="danger" accessibilityLiveRegion="polite">
        ⚠ {refreshError}
      </Text>
    );
  }
  if (result.recsError) {
    return (
      <Text variant="bodySmall" color="textMuted" accessibilityLiveRegion="polite">
        ≈ Önerileri şu an getiremedim: {result.recsError}
      </Text>
    );
  }
  const p = result.parsed;
  const ready =
    result.source !== 'demo' &&
    !result.clarification &&
    !result.reply &&
    (p.category !== null || p.reference_product !== null);
  if (!ready) return null;
  if (result.recommendations.length === 0) {
    return (
      <Text variant="bodySmall" color="textMuted" accessibilityLiveRegion="polite">
        {result.cheapest !== null
          ? 'Bu bütçede ürün bulamadım. Yukarıdan bütçeyi artırmayı deneyebilirsin.'
          : 'Bu ölçütlere uyan ürün bulamadım. Şartları biraz gevşetmeyi dene.'}
      </Text>
    );
  }
  // "Bunu seç": incelenen ürünün yerine bu alternatifi seçer → favorilere girer, tasarruf raporunda sayılır.
  // Yalnızca incelenen ürün varsa ve önerilen ürün katalogda (uygulamada) açılabiliyorsa gösterilir.
  const reference = result.reference;
  const chooseProps = (r: RecommendResult['recommendations'][number]) => {
    if (!reference || r.product.id === reference.productId || !getProduct(r.product.id)) return {};
    return {
      chosen: favorites[r.product.id]?.referenceId === reference.productId,
      onChoose: () => {
        chooseAlternative(r.product.id, reference.productId);
        const diff = reference.price - r.offer.price;
        showToast(
          diff >= 1
            ? `Seçildi: ${formatPrice(diff)} olası tasarruf raporuna eklendi`
            : 'Seçildi ve favorilere eklendi',
        );
      },
    };
  };
  return (
    <View style={styles.recs}>
      <Text variant="bodySmall" accessibilityRole="header" style={styles.recsTitle}>
        {result.reference
          ? `${result.reference.label} yerine bakabileceğin seçenekler:`
          : 'Senin için seçtiklerim:'}
      </Text>
      {result.fallbackUsed ? (
        <Text variant="caption" color="textMuted">
          Hızlı sonuç gösteriliyor: açıklamalar şablonla yazıldı.
        </Text>
      ) : null}
      {result.recommendations.map((r) => (
        <RecommendationCard
          key={r.product.id}
          item={r}
          referenceLabel={result.reference?.label}
          onOpen={getProduct(r.product.id) ? () => onOpen(r.product.id) : undefined}
          {...chooseProps(r)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  recs: { gap: spacing.sm, width: '100%' },
  recsTitle: { fontWeight: '700' },
  list: { padding: spacing.lg, gap: spacing.md },
  bubble: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: spacing.md,
    gap: spacing.sm,
    maxWidth: '90%',
  },
  userBubble: { alignSelf: 'flex-end' },
  assistantWrap: { alignSelf: 'flex-start', gap: spacing.sm, maxWidth: '100%' },
  understood: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  examples: { gap: spacing.sm, marginTop: spacing.sm },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
  },
  inputCol: { flex: 1, gap: spacing.xs },
  input: {
    minHeight: minTouch,
    maxHeight: 120,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
  },
  send: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
