import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch } from '@/theme/theme';

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Ana sayfa', icon: 'home' },
  { name: 'asistan', title: 'Asistan', icon: 'assistant' },
  { name: 'karsilastir', title: 'Karşılaştır', icon: 'compare' },
  { name: 'favoriler', title: 'Favoriler', icon: 'heart' },
  { name: 'profil', title: 'Profil', icon: 'profile' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          minHeight: minTouch + 12,
        },
        tabBarLabelStyle: { fontSize: 12 },
      }}
    >
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarAccessibilityLabel: t.title,
            tabBarIcon: ({ color }) => <TabIcon name={t.icon} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}

// Sekme simgesi, sekmenin kendi rengini (etkin/pasif) kullanır.
function TabIcon({ name, color }: { name: IconName; color: ColorValue }) {
  const { colors } = useTheme();
  const key = color === colors.accent ? 'accent' : 'textMuted';
  return <Icon name={name} size={22} color={key} />;
}
