import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { formatPercent } from '@/domain/percent';
import { colors, fonts, radius, spacing } from '@/theme';

type ProgressBarProps = {
  label: string;
  done: number;
  total: number;
  color?: string;
};

export function ProgressBar({ label, done, total, color = colors.caught }: ProgressBarProps) {
  const { i18n } = useTranslation();
  const ratio = total === 0 ? 0 : done / total;
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>
          {done}/{total} · {formatPercent(done, total, i18n.language)}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${ratio * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  value: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
