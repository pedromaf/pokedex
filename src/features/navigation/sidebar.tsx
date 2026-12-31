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
import { colors, fonts, radius, SIDEBAR_WIDTH, spacing } from '@/theme';

type Route = BottomTabBarProps['state']['routes'][number];

type SidebarProps = BottomTabBarProps & { onNavigate?: () => void };

export function Sidebar({ state, descriptors, emitter, navigateToTab, onNavigate }: SidebarProps) {
  const { t } = useTranslation();
  const { session } = useSession();
  const pathname = usePathname();

  function open(route: Route, focused: boolean) {
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    onNavigate?.();
  }

  return (
    <SafeAreaView style={styles.sidebar} edges={['top', 'left', 'bottom']}>
      <View style={styles.brand}>
        <PokeballSilhouette size={24} color={colors.accent} />
        <Text style={styles.brandName}>{t('app.name')}</Text>
      </View>
      <View accessibilityRole="tablist" style={styles.items}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          return (
            <Fragment key={route.key}>
              {route.name === 'settings' ? <View style={styles.divider} /> : null}
              <SidebarItem
                label={options.title ?? route.name}
                focused={focused}
                icon={options.tabBarIcon}
                onPress={() => open(route, focused)}
                testID={`sidebar-${route.name}`}
              />
              {route.name === 'storage' ? (
                <View style={styles.subItems}>
                  {STORAGE_KINDS.map((kind) => {
                    const href = storageHref(kind);
                    const active = pathname === href || (kind === 'home' && pathname === '/storage');
                    return (
                      <SidebarSubItem
                        key={kind}
                        label={t(kind === 'home' ? 'boxes.home' : 'boxes.bank')}
                        focused={active}
                        onPress={() => {
                          if (!active) router.navigate(href);
                          onNavigate?.();
                        }}
                        testID={`sidebar-storage-${kind}`}
                      />
                    );
                  })}
                </View>
              ) : null}
            </Fragment>
          );
        })}
      </View>
      {session?.user.email ? (
        <View style={styles.account}>
          <View style={styles.avatar}>
            <Text style={styles.avatarLetter}>{session.user.email.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.accountEmail} numberOfLines={1}>
            {session.user.email}
          </Text>
        </View>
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
      {icon?.({ focused, color: focused ? colors.accent : colors.textMuted, size: 18 })}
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
      style={[styles.subItem, hovered && styles.itemHovered, focused && styles.subItemFocused]}
      testID={testID}>
      <Text style={[styles.subItemLabel, { color: focused ? colors.text : colors.textMuted }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: SIDEBAR_WIDTH,
    backgroundColor: colors.sidebar,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.md,
    gap: spacing.xl,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  brandName: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 20,
    letterSpacing: -0.3,
  },
  items: {
    flex: 1,
    gap: 2,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  itemHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  itemFocused: {
    backgroundColor: colors.accentTint,
  },
  itemLabel: {
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  subItems: {
    marginLeft: spacing.xl,
    paddingLeft: spacing.sm,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
    gap: 2,
  },
  subItem: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  subItemFocused: {
    backgroundColor: colors.surfaceRaised,
  },
  subItemLabel: {
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  divider: {
    height: 1,
    marginVertical: spacing.sm,
    marginHorizontal: spacing.sm,
    backgroundColor: colors.border,
  },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm + 2,
    borderRadius: radius.lg - 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(11, 12, 17, 0.4)',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentTint,
  },
  avatarLetter: {
    color: colors.accent,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
  accountEmail: {
    flex: 1,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
});
