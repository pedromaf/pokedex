import { router } from 'expo-router';
import { Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import { BackButton } from './screen';
import { useHover } from './use-hover';

type Crumb = { label: string; href: string };

type BreadcrumbProps = {
  trail: readonly Crumb[];
  current: string;
  actions?: ReactNode;
  testID?: string;
};

export function Breadcrumb({ trail, current, actions, testID }: BreadcrumbProps) {
  const back = trail[trail.length - 1];

  return (
    <View style={styles.header}>
      {back ? <BackButton backTo={back.href} /> : null}
      <View style={styles.crumbs}>
        {trail.map((crumb, index) => (
          <Fragment key={crumb.href}>
            <CrumbLink crumb={crumb} testID={index === 0 ? testID : undefined} />
            <Text style={styles.separator}>/</Text>
          </Fragment>
        ))}
        <Text style={styles.current} numberOfLines={1}>
          {current}
        </Text>
      </View>
      {actions}
    </View>
  );
}

function CrumbLink({ crumb, testID }: { crumb: Crumb; testID?: string }) {
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.navigate(crumb.href as never)}
      {...hoverProps}
      style={styles.link}
      testID={testID}>
      <Text style={[styles.crumb, hovered && styles.crumbHovered]} numberOfLines={1}>
        {crumb.label}
      </Text>
    </Pressable>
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
  link: {
    flexShrink: 1,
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
