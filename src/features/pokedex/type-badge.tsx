import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { fonts, radius, spacing } from '@/theme';
import { typeTint } from '@/theme/type-colors';

export function TypeBadge({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const { t } = useTranslation();
  const tint = typeTint(slug);

  return (
    <View
      style={[
        styles.badge,
        compact && styles.compact,
        { backgroundColor: tint.background, borderColor: tint.border },
      ]}>
      <Text style={[styles.label, compact && styles.compactLabel, { color: tint.text }]} numberOfLines={1}>
        {t(`types.${slug}`, { defaultValue: slug })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    minWidth: 72,
  },
  compact: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
    minWidth: 64,
  },
  label: {
    fontSize: 13,
    fontFamily: fonts.bold,
  },
  compactLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
  },
});
