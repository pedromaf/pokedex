import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/theme';

import { ModalCard, ModalHeader, useModalLayout } from './modal-card';
import { TextField } from './text-field';
import { useHover } from './use-hover';

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
  detail?: string;
  icon?: ReactNode;
};

type SelectFieldProps<T extends string | number> = {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  placeholder: string;
  onChange: (value: T | null) => void;
  clearable?: boolean;
  hint?: string;
  required?: boolean;
  error?: string | null;
  testID?: string;
};

export function SelectField<T extends string | number>({
  label,
  value,
  options,
  placeholder,
  onChange,
  clearable = true,
  hint,
  required,
  error,
  testID,
}: SelectFieldProps<T>) {
  const { t } = useTranslation();
  const { padding, wide } = useModalLayout();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { hovered, hoverProps } = useHover();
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
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        {...hoverProps}
        style={[styles.input, hovered && styles.inputHovered, error ? styles.invalid : null]}
        testID={testID}>
        <View style={styles.inputContent}>
          {selected?.icon}
          <Text style={[selected ? styles.value : styles.placeholder, styles.inputText]} numberOfLines={1}>
            {selected?.label ?? placeholder}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
      {hint ? <Text style={styles.detail}>{hint}</Text> : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <ModalCard visible={open} onRequestClose={() => setOpen(false)} size="sm">
        <ModalHeader title={label} onClose={() => setOpen(false)}>
          {options.length > 12 ? (
            <TextField
              label={t('common.search')}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoFocus={wide}
            />
          ) : null}
        </ModalHeader>
        <FlatList
          data={visible}
          keyExtractor={(option) => String(option.value)}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          contentContainerStyle={{ padding: padding - spacing.sm }}
          ListHeaderComponent={
            clearable ? (
              <Option selected={value === null} onPress={() => choose(null)}>
                <Text style={styles.placeholder}>{placeholder}</Text>
              </Option>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Option
              selected={item.value === value}
              onPress={() => choose(item.value)}
              testID={testID ? `${testID}-option-${item.value}` : undefined}>
              <View style={styles.optionContent}>
                {item.icon}
                <View style={styles.optionText}>
                  <Text style={styles.value}>{item.label}</Text>
                  {item.detail ? <Text style={styles.detail}>{item.detail}</Text> : null}
                </View>
              </View>
            </Option>
          )}
        />
      </ModalCard>
    </View>
  );
}

function Option({
  selected,
  onPress,
  children,
  testID,
}: {
  selected: boolean;
  onPress: () => void;
  children: ReactNode;
  testID?: string;
}) {
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      {...hoverProps}
      style={[
        styles.option,
        hovered && styles.optionHovered,
        selected && styles.optionSelected,
        selected && hovered && styles.optionSelectedHovered,
      ]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  label: {
    color: colors.textMuted,
    fontSize: 13,
    fontFamily: fonts.medium,
  },
  required: {
    color: colors.accent,
  },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  invalid: {
    borderColor: colors.accent,
  },
  error: {
    color: colors.accent,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  inputHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  value: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  placeholder: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  inputContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inputText: {
    flexShrink: 1,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  optionText: {
    flex: 1,
  },
  list: {
    flexShrink: 1,
  },
  option: {
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  optionHovered: {
    backgroundColor: colors.hover,
  },
  optionSelected: {
    backgroundColor: colors.accentTint,
  },
  optionSelectedHovered: {
    backgroundColor: colors.accentTintHovered,
  },
  detail: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
});
