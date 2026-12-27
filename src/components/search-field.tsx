import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useIsFocused } from 'expo-router';
import { type ComponentRef, type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fonts, radius, spacing, useLayout } from '@/theme';

const webInput = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export type SearchFieldHandle = {
  focus: () => void;
};

type SearchFieldProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  shortcut?: boolean;
  testID?: string;
  ref?: Ref<SearchFieldHandle>;
};

export function SearchField({
  value,
  onChangeText,
  placeholder,
  clearLabel,
  shortcut = false,
  testID,
  ref,
}: SearchFieldProps) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }), []);
  const screenFocused = useIsFocused();
  const shortcutActive = Platform.OS === 'web' && shortcut && screenFocused;
  const { desktop } = useLayout();

  useEffect(() => {
    if (!shortcutActive) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== '/' || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      )
        return;
      if (document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      inputRef.current?.focus();
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutActive]);

  return (
    <View style={[styles.field, focused && styles.focused]}>
      <MaterialCommunityIcons name="magnify" size={18} color={colors.textMuted} style={styles.icon} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accent}
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyPress={(event) => {
          if (event.nativeEvent.key !== 'Escape') return;
          onChangeText('');
          inputRef.current?.blur();
        }}
        style={[styles.input, webInput]}
        testID={testID}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={8}
          onPress={() => onChangeText('')}
          style={styles.clear}>
          <Text style={styles.clearGlyph}>×</Text>
        </Pressable>
      ) : shortcutActive && desktop && !focused ? (
        <View style={styles.hint}>
          <Text style={styles.hintGlyph}>/</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.pill,
    minWidth: 200,
  },
  focused: {
    borderColor: colors.accent,
  },
  icon: {
    marginLeft: spacing.md + 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: 'transparent',
    color: colors.text,
    fontFamily: fonts.regular,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    fontSize: 14,
  },
  clear: {
    paddingHorizontal: spacing.md,
  },
  clearGlyph: {
    color: colors.textMuted,
    fontSize: 18,
  },
  hint: {
    marginRight: spacing.md,
    paddingHorizontal: 6,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hintGlyph: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
});
