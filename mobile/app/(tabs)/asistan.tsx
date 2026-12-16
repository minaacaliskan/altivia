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

import { Badge, DemoBadge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { demoAnalyze, MAX_MESSAGE_LENGTH, type DemoAnalysis } from '@/lib/demoAnalyze';
import { formatPrice } from '@/lib/format';
import { filterProducts } from '@/lib/products';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing, withAlpha } from '@/theme/theme';

type Message =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; text: string; analysis?: DemoAnalysis }
  | { id: string; role: 'thinking' };

const GREETING: Message = {
  id: 'greeting',
  role: 'assistant',
  text: 'Merhaba! Ne almak istediğini kendi cümlenle yaz. Bütçeni ve ne için kullanacağını da söylersen daha iyi öneririm.',
};

const examples = [
  'Ders ve yazılım için 25.000 TL altı laptop',
  'Koşu için 3.000 TL altı kablosuz kulaklık',
  'Annem için basit ve ucuz bir telefon',
];

// Gerçek asistanın cevabı Faz 6'da gelecek; buradaki cevap yalnızca demo akıştır.
const THINKING_MS = 900;

export default function AssistantScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { ornek } = useLocalSearchParams<{ ornek?: string }>();

  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList<Message>>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Ana sayfadan örnek cümle ile gelindiyse yazı alanına koy (parametre değişince bir kez).
  const [seenExample, setSeenExample] = useState<string | undefined>();
  if (ornek !== seenExample) {
    setSeenExample(ornek);
    if (ornek) setDraft(ornek.slice(0, MAX_MESSAGE_LENGTH));
  }

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const send = useCallback((raw: string) => {
    const text = raw.trim();
    if (!text) return;
    const stamp = Date.now();
    setDraft('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${stamp}`, role: 'user', text },
      { id: `t-${stamp}`, role: 'thinking' },
    ]);
    const timer = setTimeout(() => {
      const analysis = demoAnalyze(text);
      setMessages((prev) => [
        ...prev.filter((m) => m.role !== 'thinking'),
        {
          id: `a-${stamp}`,
          role: 'assistant',
          text: analysis.clarifyingQuestion ?? 'Şunu anladım:',
          analysis: analysis.clarifyingQuestion ? undefined : analysis,
        },
      ]);
    }, THINKING_MS);
    timers.current.push(timer);
  }, []);

  const openResults = useCallback(
    (analysis: DemoAnalysis) => {
      router.push({
        pathname: '/sonuclar',
        params: {
          ...(analysis.categoryId ? { kategori: analysis.categoryId } : {}),
          ...(analysis.maxBudget ? { butce: String(analysis.maxBudget) } : {}),
          ...(analysis.purpose ? { amac: analysis.purpose } : {}),
        },
      });
    },
    [router],
  );

  const onlyGreeting = messages.length === 1;

  const renderItem = useCallback(
    ({ item }: { item: Message }) => {
      if (item.role === 'thinking') {
        return (
          <View
            style={styles.assistantWrap}
            accessibilityRole="progressbar"
            accessibilityLabel="Asistan düşünüyor"
          >
            <Skeleton height={20} width={180} />
            <Skeleton height={20} width={120} />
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
      const a = item.analysis;
      const matchCount = a
        ? filterProducts({ categoryId: a.categoryId, maxBudget: a.maxBudget }).length
        : 0;
      return (
        <View style={styles.assistantWrap}>
          <View
            style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text>{item.text}</Text>
            {a ? (
              <View style={styles.understood}>
                <View style={styles.chips}>
                  {a.categoryName ? (
                    <Badge label={`Ürün: ${a.categoryName}`} tone="neutral" />
                  ) : null}
                  {a.maxBudget ? (
                    <Badge label={`Bütçe: ≤ ${formatPrice(a.maxBudget)}`} tone="neutral" />
                  ) : null}
                  {a.purpose ? <Badge label={`Amaç: ${a.purpose}`} tone="neutral" /> : null}
                </View>
                {!a.maxBudget ? (
                  <Text variant="bodySmall" color="textMuted">
                    Bütçeni de yazarsan sonuçları ona göre daraltırım.
                  </Text>
                ) : null}
                <Button
                  label={`Sonuçları gör (${matchCount} ürün)`}
                  onPress={() => openResults(a)}
                />
              </View>
            ) : null}
            {item.id !== 'greeting' ? <DemoBadge /> : null}
          </View>
        </View>
      );
    },
    [colors, openResults],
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
                  <Chip key={e} label={e} onPress={() => send(e)} />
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
              onSubmitEditing={() => send(draft)}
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
            onPress={() => send(draft)}
            disabled={!draft.trim()}
            accessibilityRole="button"
            accessibilityLabel="Gönder"
            accessibilityState={{ disabled: !draft.trim() }}
            style={({ pressed }) => [
              styles.send,
              { backgroundColor: colors.primary },
              pressed && { backgroundColor: withAlpha(colors.primary, 0.8) },
              !draft.trim() && { opacity: 0.45 },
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
