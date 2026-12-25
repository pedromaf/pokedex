import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { type Connection as StorageKind } from '@/domain/transfer';
import { colors, radius, spacing } from '@/theme';

export const STORAGE_KINDS: readonly StorageKind[] = ['home', 'bank'];

export function storageHref(kind: StorageKind) {
  return kind === 'home' ? ('/storage/home' as const) : ('/storage/bank' as const);
}

export function StorageNav({ kind }: { kind: StorageKind }) {
  const { t } = useTranslation();

  return (
    <View accessibilityRole="tablist" style={styles.nav}>
      {STORAGE_KINDS.map((option) => {
        const active = option === kind;
        return (
          <Pressable
            key={option}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) router.replace(storageHref(option));
            }}
            style={[styles.item, active && styles.itemActive]}
            testID={`storage-nav-${option}`}>
            <Text style={[styles.label, active && styles.labelActive]}>
              {t(option === 'home' ? 'boxes.home' : 'boxes.bank')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  item: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopLeftRadius: radius.sm,
    borderTopRightRadius: radius.sm,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  itemActive: {
    borderBottomColor: colors.accent,
  },
  label: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  labelActive: {
    color: colors.text,
  },
});
