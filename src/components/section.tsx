import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentProps, type PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing, useLayout } from '@/theme';

type SectionProps = PropsWithChildren<{
  title: string;
  icon?: ComponentProps<typeof MaterialCommunityIcons>['name'];
  description?: string;
}>;

export function Section({ title, icon, description, children }: SectionProps) {
  const { desktop } = useLayout();

  return (
    <View style={[styles.section, desktop && styles.sectionDesktop]}>
      <View style={styles.header}>
        {icon ? (
          <View style={styles.tile}>
            <MaterialCommunityIcons name={icon} size={20} color={colors.accent} />
          </View>
        ) : null}
        <View style={styles.titles}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sectionDesktop: {
    padding: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  tile: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.accentTint,
  },
  titles: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 17,
  },
  description: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  body: {
    gap: spacing.lg,
  },
});
