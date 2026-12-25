import { router, usePathname } from 'expo-router';
import { type BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PokeballSilhouette } from '@/components/pokeball-silhouette';
import { useHover } from '@/components/use-hover';
import { useSession } from '@/features/auth/session-provider';
import { STORAGE_KINDS, storageHref } from '@/features/boxes/storage-nav';
import { colors, radius, SIDEBAR_WIDTH, spacing } from '@/theme';

type Route = BottomTabBarProps['state']['routes'][number];

export function Sidebar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { session } = useSession();
  const pathname = usePathname();

  function open(route: Route, focused: boolean) {
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigateToTab(route.key);
  }

  return (
    <SafeAreaView style={styles.sidebar} edges={['top', 'left', 'bottom']}>
      <View style={styles.brand}>
        <PokeballSilhouette size={28} color={colors.accent} />
        <Text style={styles.brandName}>{t('app.name')}</Text>
      </View>
      <View accessibilityRole="tablist" style={styles.items}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          return (
            <Fragment key={route.key}>
              <SidebarItem
                label={options.title ?? route.name}
                focused={focused}
                icon={options.tabBarIcon}
                onPress={() => open(route, focused)}
                testID={`sidebar-${route.name}`}
              />
              {route.name === 'storage'
                ? STORAGE_KINDS.map((kind) => {
                    const href = storageHref(kind);
                    const active = pathname === href || (kind === 'home' && pathname === '/storage');
                    return (
                      <SidebarSubItem
                        key={kind}
                        label={t(kind === 'home' ? 'boxes.home' : 'boxes.bank')}
                        focused={active}
                        onPress={() => {
                          if (!active) router.navigate(href);
                        }}
                        testID={`sidebar-storage-${kind}`}
                      />
                    );
                  })
                : null}
            </Fragment>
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

type SidebarSubItemProps = {
  label: string;
  focused: boolean;
  onPress: () => void;
  testID: string;
};

function SidebarSubItem({ label, focused, onPress, testID }: SidebarSubItemProps) {
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      {...hoverProps}
      style={[styles.subItem, hovered && styles.itemHovered]}
      testID={testID}>
      <View style={[styles.subMarker, focused && styles.markerFocused]} />
      <Text style={[styles.subItemLabel, { color: focused ? colors.text : colors.textMuted }]}>{label}</Text>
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
  subItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginLeft: spacing.xl + spacing.sm,
    paddingVertical: spacing.xs + 2,
    paddingRight: spacing.md,
    borderRadius: radius.sm,
  },
  subMarker: {
    width: 2,
    alignSelf: 'stretch',
    borderRadius: 1,
    backgroundColor: colors.border,
  },
  subItemLabel: {
    fontSize: 14,
    fontWeight: '500',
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
