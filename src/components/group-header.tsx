import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

type GroupHeaderProps = {
  title: string;
  detail?: string;
  count?: string;
  testID?: string;
};

export function GroupHeader({ title, detail, count, testID }: GroupHeaderProps) {
  return (
    <View style={styles.header} testID={testID}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {detail ? (
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      ) : null}
      <View style={styles.line} />
      {count ? <Text style={styles.count}>{count}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.displaySemibold,
    fontSize: 14,
  },
  detail: {
    flexShrink: 1,
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  line: {
    flex: 1,
    height: 1,
    minWidth: spacing.lg,
    backgroundColor: colors.border,
  },
  count: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
});
