import { useTranslation } from 'react-i18next';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { formatPercent } from '@/domain/percent';
import { colors, fonts, radius, spacing, useLayout } from '@/theme';

type ProgressCardProps = {
  label: string;
  done: number;
  total: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function ProgressCard({
  label,
  done,
  total,
  color = colors.caught,
  style,
  testID,
}: ProgressCardProps) {
  const { i18n } = useTranslation();
  const { desktop } = useLayout();
  const ratio = total === 0 ? 0 : Math.min(1, done / total);

  return (
    <View style={[styles.card, desktop && styles.cardDesktop, style]} testID={testID}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.values}>
        <Text style={[styles.percent, desktop && styles.percentDesktop]}>{formatPercent(done, total, i18n.language)}</Text>
        <Text style={styles.count}>
          {done} / {total}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardDesktop: {
    padding: spacing.lg,
  },
  label: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  values: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  percent: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  percentDesktop: {
    fontSize: 28,
  },
  count: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    marginTop: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
