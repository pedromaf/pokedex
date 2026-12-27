import { router } from 'expo-router';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import { BackButton } from './screen';
import { useHover } from './use-hover';

type BreadcrumbProps = {
  parent: { label: string; href: string };
  current: string;
  actions?: ReactNode;
  testID?: string;
};

export function Breadcrumb({ parent, current, actions, testID }: BreadcrumbProps) {
  const { hovered, hoverProps } = useHover();

  return (
    <View style={styles.header}>
      <BackButton backTo={parent.href} />
      <View style={styles.crumbs}>
        <Pressable
          accessibilityRole="link"
          onPress={() => router.navigate(parent.href as never)}
          {...hoverProps}
          testID={testID}>
          <Text style={[styles.crumb, hovered && styles.crumbHovered]} numberOfLines={1}>
            {parent.label}
          </Text>
        </Pressable>
        <Text style={styles.separator}>/</Text>
        <Text style={styles.current} numberOfLines={1}>
          {current}
        </Text>
      </View>
      {actions}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  crumbs: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: 0,
  },
  crumb: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  crumbHovered: {
    color: colors.text,
  },
  separator: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
    opacity: 0.6,
  },
  current: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
  },
});
