import { type ComponentRef, useEffect, useRef } from 'react';
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useHover } from '@/components/use-hover';
import { colors, fonts, radius, spacing } from '@/theme';

export type NavItem<K extends string> = { key: K; label: string };

export function DetailNav<K extends string>({
  items,
  active,
  onSelect,
  padding,
  onLayout,
}: {
  items: NavItem<K>[];
  active: K;
  onSelect: (key: K, timeStamp: number) => void;
  padding: number;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const positions = useRef(new Map<string, number>());

  useEffect(() => {
    const x = positions.current.get(active);
    if (x !== undefined) scrollRef.current?.scrollTo({ x: Math.max(0, x - padding), animated: true });
  }, [active, padding]);

  return (
    <View style={styles.nav} onLayout={onLayout} accessibilityRole="tablist">
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.items, { paddingHorizontal: padding }]}>
        {items.map((item) => (
          <NavButton
            key={item.key}
            label={item.label}
            active={item.key === active}
            onPress={(event) => onSelect(item.key, event.timeStamp)}
            onLayout={(event) => positions.current.set(item.key, event.nativeEvent.layout.x)}
            testID={`pokedex-nav-${item.key}`}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function NavButton({
  label,
  active,
  onPress,
  onLayout,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: (event: GestureResponderEvent) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  testID: string;
}) {
  const { hovered, hoverProps } = useHover();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onLayout={onLayout}
      {...hoverProps}
      style={[styles.item, hovered && !active && styles.itemHovered, active && styles.itemActive]}
      testID={testID}>
      <Text style={[styles.label, (active || hovered) && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  nav: {
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  items: {
    gap: spacing.xs,
  },
  item: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  itemHovered: {
    backgroundColor: colors.hover,
  },
  itemActive: {
    backgroundColor: colors.accentTint,
    borderColor: 'rgba(239, 68, 68, 0.35)',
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
