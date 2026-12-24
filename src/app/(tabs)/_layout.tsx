import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import { type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { colors } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function tabIcon(name: IconName) {
  return function TabIcon({ focused, size }: { focused: boolean; size: number }) {
    return (
      <MaterialCommunityIcons
        name={name}
        color={focused ? colors.accent : colors.textMuted}
        size={size}
      />
    );
  };
}

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: t('tabs.dashboard'), tabBarIcon: tabIcon('view-dashboard-outline') }}
      />
      <Tabs.Screen
        name="games"
        options={{ title: t('tabs.games'), tabBarIcon: tabIcon('gamepad-variant-outline') }}
      />
      <Tabs.Screen
        name="living-dex"
        options={{ title: t('tabs.livingDex'), tabBarIcon: tabIcon('pokeball') }}
      />
      <Tabs.Screen
        name="storage"
        options={{ title: t('tabs.storage'), tabBarIcon: tabIcon('package-variant-closed') }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: t('tabs.settings'), tabBarIcon: tabIcon('cog-outline') }}
      />
    </Tabs>
  );
}
