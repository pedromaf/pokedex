import { createContext, type PropsWithChildren, type ReactNode, use } from 'react';
import { useTranslation } from 'react-i18next';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors, fonts, radius, spacing, useLayout } from '@/theme';

const RowContext = createContext(false);

export function DetailSection({
  title,
  aside,
  children,
  testID,
}: PropsWithChildren<{ title: string; aside?: string; testID?: string }>) {
  const { desktop } = useLayout();
  return (
    <View style={styles.section} testID={testID}>
      <View style={[styles.sectionHeader, desktop && styles.sectionHeaderDesktop]}>
        <Text style={[styles.sectionTitle, desktop && styles.sectionTitleDesktop]} accessibilityRole="header">
          {title}
        </Text>
        {aside ? (
          <Text style={[styles.sectionAside, desktop && styles.sectionAsideDesktop]}>{aside}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function Card({
  title,
  aside,
  children,
  style,
  testID,
}: PropsWithChildren<{ title?: string; aside?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }>) {
  const { desktop } = useLayout();
  const inRow = use(RowContext);
  return (
    <View
      style={[styles.card, desktop && styles.cardDesktop, inRow && styles.cardInRow, style]}
      testID={testID}>
      {title ? (
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>{title}</Text>
          {typeof aside === 'string' ? <Text style={styles.cardAside}>{aside}</Text> : aside}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function CardRow({ children }: PropsWithChildren) {
  const { desktop } = useLayout();
  return (
    <RowContext value={desktop}>
      <View style={[styles.cardRow, desktop && styles.cardRowDesktop]}>{children}</View>
    </RowContext>
  );
}

export function InfoLine({
  label,
  children,
  last = false,
}: {
  label: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <View style={[styles.line, !last && styles.lineDivider]}>
      <Text style={styles.lineLabel}>{label}</Text>
      {typeof children === 'string' || typeof children === 'number' ? (
        <Text style={styles.lineValue}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'accent' }) {
  return (
    <View style={[styles.tag, tone === 'accent' && styles.tagAccent]}>
      <Text style={[styles.tagLabel, tone === 'accent' && styles.tagLabelAccent]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function NoData() {
  const { t } = useTranslation();
  return <Text style={styles.noData}>{t('pokedex.noData')}</Text>;
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.lg,
  },
  sectionHeader: {
    gap: spacing.xs,
  },
  sectionHeaderDesktop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 22,
  },
  sectionTitleDesktop: {
    fontSize: 26,
  },
  sectionAside: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  sectionAsideDesktop: {
    flexShrink: 1,
    textAlign: 'right',
  },
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardInRow: {
    flexGrow: 1,
    flexBasis: 0,
  },
  cardDesktop: {
    padding: spacing.xl,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  cardTitle: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 16,
  },
  cardAside: {
    flexShrink: 1,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    textAlign: 'right',
  },
  cardRow: {
    gap: spacing.lg,
  },
  cardRowDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: spacing.sm + 2,
  },
  lineDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  lineLabel: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  lineValue: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
    textAlign: 'right',
  },
  tag: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  tagAccent: {
    backgroundColor: colors.accentTint,
  },
  tagLabel: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  tagLabelAccent: {
    color: colors.text,
  },
  noData: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontStyle: 'italic',
  },
});
