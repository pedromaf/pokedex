import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { TextField } from './text-field';

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
  detail?: string;
};

type SelectFieldProps<T extends string | number> = {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  placeholder: string;
  onChange: (value: T | null) => void;
  testID?: string;
};

export function SelectField<T extends string | number>({
  label,
  value,
  options,
  placeholder,
  onChange,
  testID,
}: SelectFieldProps<T>) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((option) => option.value === value);
  const normalized = query.trim().toLowerCase();
  const visible = normalized
    ? options.filter((option) => option.label.toLowerCase().includes(normalized))
    : options;

  function choose(next: T | null) {
    onChange(next);
    setOpen(false);
    setQuery('');
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={styles.input}
        testID={testID}>
        <Text style={selected ? styles.value : styles.placeholder} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.header}>
              <Text style={styles.title}>{label}</Text>
              <Pressable accessibilityRole="button" onPress={() => setOpen(false)} hitSlop={12}>
                <Text style={styles.close}>{t('common.close')}</Text>
              </Pressable>
            </View>
            {options.length > 12 ? (
              <TextField label={t('common.search')} value={query} onChangeText={setQuery} autoCorrect={false} />
            ) : null}
            <FlatList
              data={visible}
              keyExtractor={(option) => String(option.value)}
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={
                <Pressable accessibilityRole="button" onPress={() => choose(null)} style={styles.option}>
                  <Text style={styles.placeholder}>{placeholder}</Text>
                </Pressable>
              }
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: item.value === value }}
                  onPress={() => choose(item.value)}
                  style={[styles.option, item.value === value && styles.optionSelected]}>
                  <Text style={styles.value}>{item.label}</Text>
                  {item.detail ? <Text style={styles.detail}>{item.detail}</Text> : null}
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  label: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  value: {
    color: colors.text,
    fontSize: 16,
  },
  placeholder: {
    color: colors.textMuted,
    fontSize: 16,
  },
  chevron: {
    color: colors.textMuted,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '80%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  close: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  option: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  optionSelected: {
    backgroundColor: colors.surfaceRaised,
  },
  detail: {
    color: colors.textMuted,
    fontSize: 12,
  },
});
