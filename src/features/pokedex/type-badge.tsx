import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { fonts, radius, spacing } from '@/theme';
import { LIGHT_TEXT, typeColor, typeTextColor } from '@/theme/type-colors';

export function TypeBadge({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const { t } = useTranslation();
  const color = typeTextColor(slug);

  return (
    <View style={[styles.badge, compact && styles.compact, { backgroundColor: typeColor(slug) }]}>
      <Text
        style={[
          styles.label,
          compact && styles.compactLabel,
          { color },
          color === LIGHT_TEXT && styles.shadow,
        ]}
        numberOfLines={1}>
        {t(`types.${slug}`, { defaultValue: slug })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignItems: 'center',
    minWidth: 72,
  },
  compact: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    minWidth: 64,
  },
  label: {
    fontSize: 13,
    fontFamily: fonts.bold,
  },
  shadow: {
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowRadius: 2,
    textShadowOffset: { width: 0, height: 1 },
  },
  compactLabel: {
    fontFamily: fonts.semibold,
    fontSize: 12,
  },
});
