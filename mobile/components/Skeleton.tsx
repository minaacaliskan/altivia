import { useEffect } from 'react';
import { type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { motion, radius } from '@/theme/theme';

type Props = {
  height: number;
  width?: DimensionValue;
  style?: StyleProp<ViewStyle>;
};

/** Yükleniyor durumunda boş ekran yerine gösterilen iskelet. Sistem "hareketi azalt" açıksa titremez. */
export function Skeleton({ height, width = '100%', style }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withRepeat(withTiming(0.5, { duration: motion.slow * 3 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduceMotion, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        { height, width, borderRadius: radius.card, backgroundColor: colors.surface2 },
        animatedStyle,
        style,
      ]}
    />
  );
}
