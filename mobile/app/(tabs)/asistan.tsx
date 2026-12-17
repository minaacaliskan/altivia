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
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TypingIndicator } from '@/components/TypingIndicator';
import {
  analyzeText,
  isFailure,
  MAX_MESSAGE_LENGTH,
  type AnalyzeFailure,
  type AnalyzeResult,
  type Parsed,
} from '@/lib/analyze';
import { filterProducts } from '@/lib/products';
import { greetingFor } from '@/lib/suggestions';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing, withAlpha } from '@/theme/theme';

type Message =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; text: string; result?: AnalyzeResult }
  | { id: string; role: 'error'; failure: AnalyzeFailure; retryText: string }
  | { id: string; role: 'thinking' };

/** "daha ucuz olsun" gibi kısa devam mesajları önceki ölçütlerle birlikte çözümlenir. */
const FOLLOW_UP = /^\s*(daha|biraz|bütçeyi|bütçe)\b/i;

const examples = [
  'Ders ve yazılım için 25.000 TL altı laptop',
  'Koşu için 3.000 TL altı kablosuz kulaklık',
  'Annem için basit ve ucuz bir telefon',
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
  const lastResult = useRef<AnalyzeResult | null>(null);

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

      const outcome = await analyzeText(text, useContext ? previous.parsed : null);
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

  const editCriteria = useCallback((id: string, next: Parsed) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === id && m.role === 'assistant' && m.result
          ? // Kullanıcı düzeltince sunucunun sorusu geçersiz olur; ölçütleri kullanıcı belirler.
            { ...m, result: { ...m.result, parsed: next, clarification: null } }
          : m,
      ),
    );
    if (lastResult.current) {
      lastResult.current = { ...lastResult.current, parsed: next, clarification: null };
    }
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
              onEdit={(next) => editCriteria(item.id, next)}
              onAnswer={(option) => void send(option)}
              onQuickReply={(text) => void send(text, { withContext: true })}
              onShowResults={() => openResults(p)}
            />
          </View>
        </View>
      );
    },
    [colors, openResults, editCriteria, send, busy, latestAssistantId],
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
                {examples.map((e) => (
                  <Chip key={e} label={e} onPress={() => void send(e)} />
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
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
