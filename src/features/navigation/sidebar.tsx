import { type BottomTabBarProps } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { useHover } from '@/components/use-hover';
import { useSession } from '@/features/auth/session-provider';
import { colors, radius, SIDEBAR_WIDTH, spacing } from '@/theme';

type Route = BottomTabBarProps['state']['routes'][number];

export function Sidebar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { session } = useSession();

  function open(route: Route, focused: boolean) {
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigateToTab(route.key);
  }

  return (
    <SafeAreaView style={styles.sidebar} edges={['top', 'left', 'bottom']}>
      <View style={styles.brand}>
        <PokeballSilhouette size={28} />
        <Text style={styles.brandName}>{t('app.name')}</Text>
      </View>
      <View accessibilityRole="tablist" style={styles.items}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          return (
            <SidebarItem
              key={route.key}
              label={options.title ?? route.name}
              focused={focused}
              icon={options.tabBarIcon}
              onPress={() => open(route, focused)}
              testID={`sidebar-${route.name}`}
            />
          );
        })}
      </View>
      {session?.user.email ? (
        <Text style={styles.account} numberOfLines={1}>
          {session.user.email}
        </Text>
      ) : null}
    </SafeAreaView>
  );
}

type SidebarItemProps = {
  label: string;
  focused: boolean;
  icon: BottomTabBarProps['descriptors'][string]['options']['tabBarIcon'];
  onPress: () => void;
  testID: string;
};

function SidebarItem({ label, focused, icon, onPress, testID }: SidebarItemProps) {
  const { hovered, hoverProps } = useHover();
  const color = focused ? colors.text : colors.textMuted;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      {...hoverProps}
      style={[styles.item, hovered && styles.itemHovered, focused && styles.itemFocused]}
      testID={testID}>
      <View style={[styles.marker, focused && styles.markerFocused]} />
      {icon?.({ focused, color: focused ? colors.accent : colors.textMuted, size: 20 })}
      <Text style={[styles.itemLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: SIDEBAR_WIDTH,
    backgroundColor: colors.surface,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    gap: spacing.xl,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  brandName: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  items: {
    flex: 1,
    gap: 2,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    paddingRight: spacing.md,
    borderRadius: radius.sm,
  },
  itemHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  itemFocused: {
    backgroundColor: colors.surfaceRaised,
  },
  marker: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  markerFocused: {
    backgroundColor: colors.accent,
  },
  itemLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  account: {
    color: colors.textMuted,
    fontSize: 13,
    paddingHorizontal: spacing.sm,
  },
});
