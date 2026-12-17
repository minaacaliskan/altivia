import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { motion, radius, spacing } from '@/theme/theme';

const DOT = 8;
const STAGGER = 150;

function Dot({ progress }: { progress: SharedValue<number> }) {
  const { colors } = useTheme();
  // Yalnızca transform + opacity: UI thread'de çalışır, 60 fps (performans kuralı).
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + progress.value * 0.65,
    transform: [{ translateY: -progress.value * 4 }],
  }));
  return <Animated.View style={[styles.dot, { backgroundColor: colors.textMuted }, style]} />;
}

/**
 * Asistan cevap hazırlarken sohbet balonunda üç noktalı "yazıyor…" göstergesi.
 * Sistem "hareketi azalt" açıksa noktalar hareket etmez; ekran okuyucu "Asistan yazıyor" duyar.
 */
export function TypingIndicator() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const c = useSharedValue(0);

  useEffect(() => {
    const dots = [a, b, c];
    if (reduceMotion) {
      dots.forEach((d) => (d.value = 0.5));
      return;
    }
    const half = motion.slow * 1.5;
    dots.forEach((d, i) => {
      d.value = withDelay(
        i * STAGGER,
        withRepeat(
          withSequence(
            withTiming(1, { duration: half, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: half, easing: Easing.in(Easing.quad) }),
          ),
          -1,
        ),
      );
    });
    return () => dots.forEach((d) => cancelAnimation(d));
  }, [reduceMotion, a, b, c]);

  return (
    <View
      style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Asistan yazıyor"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.dots} importantForAccessibility="no-hide-descendants">
        <Dot progress={a} />
        <Dot progress={b} />
        <Dot progress={c} />
      </View>
      <Text variant="caption" color="textMuted" importantForAccessibility="no">
        yazıyor…
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  dots: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, height: DOT + 4 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
});
