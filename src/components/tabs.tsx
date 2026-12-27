import { type ReactNode } from 'react';
import { Pressable, ScrollView, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import { useHover } from './use-hover';

export type TabItem<T> = {
  value: T;
  label: string;
  icon?: ReactNode;
  testID?: string;
};

type TabsProps<T> = {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  leading?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Tabs<T extends string | number>({ items, value, onChange, leading, style }: TabsProps<T>) {
  return (
    <View style={[styles.tabs, style]} accessibilityRole="tablist">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {leading ? <View style={styles.leading}>{leading}</View> : null}
        {items.map((item) => (
          <Tab key={String(item.value)} item={item} active={item.value === value} onPress={onChange} />
        ))}
      </ScrollView>
    </View>
  );
}

function Tab<T>({
  item,
  active,
  onPress,
}: {
  item: TabItem<T>;
  active: boolean;
  onPress: (value: T) => void;
}) {
  const { hovered, hoverProps } = useHover();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={() => onPress(item.value)}
      {...hoverProps}
      style={[styles.tab, active && styles.tabActive]}
      testID={item.testID}>
      {item.icon}
      <Text style={[styles.label, (active || hovered) && styles.labelActive]}>{item.label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  leading: {
    paddingRight: spacing.sm,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabActive: {
    borderBottomColor: colors.accent,
  },
  label: {
    color: colors.textMuted,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  labelActive: {
    color: colors.text,
  },
});
