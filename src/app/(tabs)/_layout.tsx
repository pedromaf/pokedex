import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router/js-tabs';
import { type ComponentProps } from 'react';
import { Platform } from 'react-native';
import { useTranslation } from 'react-i18next';

import { RouteErrorScreen } from '@/features/navigation/fallback-screens';
import { Sidebar } from '@/features/navigation/sidebar';
import { colors, fonts, useLayout } from '@/theme';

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

export const unstable_settings = {
  screenErrorBoundary: RouteErrorScreen,
};

export default function TabsLayout() {
  const { t } = useTranslation();
  const { desktop } = useLayout();

  return (
    <Tabs
      tabBar={desktop ? (props) => <Sidebar {...props} /> : undefined}
      screenOptions={{
        headerShown: false,
        tabBarPosition: desktop ? 'left' : 'bottom',
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: [
          { backgroundColor: colors.sidebar, borderTopColor: colors.border },
          Platform.OS === 'web' && { height: 72, paddingTop: 6, paddingBottom: 10 },
        ],
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 14 },
        sceneStyle: { backgroundColor: colors.background },
      }}>
      <Tabs.Screen
        name="pokedex"
        options={{
          title: t('tabs.pokedex'),
          tabBarLabel: t('tabs.pokedexShort'),
          tabBarIcon: tabIcon('book-open-variant'),
        }}
      />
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
        options={{
          title: t('tabs.livingDex'),
          tabBarLabel: t('tabs.livingDexShort'),
          tabBarIcon: tabIcon('pokeball'),
        }}
      />
      <Tabs.Screen
        name="home-dex"
        options={{ title: t('tabs.homeDex'), tabBarIcon: tabIcon('book-check-outline') }}
      />
      <Tabs.Screen
        name="storage"
        options={{ title: t('tabs.storage'), tabBarIcon: tabIcon('package-variant-closed') }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarLabel: t('tabs.settingsShort'),
          tabBarIcon: tabIcon('cog-outline'),
        }}
      />
    </Tabs>
  );
}
