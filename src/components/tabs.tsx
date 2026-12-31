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

type TabListProps<T> = {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
};

type TabsProps<T> = TabListProps<T> & {
  leading?: ReactNode;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Tabs<T extends string | number>({
  items,
  value,
  onChange,
  leading,
  trailing,
  style,
}: TabsProps<T>) {
  return (
    <View style={[styles.tabs, style]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.row}>
        {leading ? <View style={styles.leading}>{leading}</View> : null}
        <TabList items={items} value={value} onChange={onChange} />
      </ScrollView>
      {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
    </View>
  );
}

export function TabList<T extends string | number>({ items, value, onChange }: TabListProps<T>) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {items.map((item) => (
        <Tab key={String(item.value)} item={item} active={item.value === value} onPress={onChange} />
      ))}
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
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  scroll: {
    flexGrow: 1,
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  leading: {
    paddingRight: spacing.sm,
  },
  trailing: {
    marginLeft: spacing.sm,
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
