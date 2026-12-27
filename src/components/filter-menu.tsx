import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentRef, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/theme';

import { useHover } from './use-hover';

const MENU_MIN_WIDTH = 200;
const MENU_MAX_HEIGHT = 360;
const MENU_OFFSET = 6;
const EDGE = 8;
const ITEM_HEIGHT = 36;
const ITEM_DETAIL_HEIGHT = 50;
const MENU_PADDING = 8;

export type FilterMenuOption<T extends string | number> = {
  value: T;
  label: string;
  detail?: string;
};

type FilterMenuProps<T extends string | number> = {
  label: string;
  allLabel: string;
  value: T | null;
  options: FilterMenuOption<T>[];
  onChange: (value: T | null) => void;
  testID: string;
};

type Anchor = { x: number; top: number; bottom: number; width: number };

export function FilterMenu<T extends string | number>({
  label,
  allLabel,
  value,
  options,
  onChange,
  testID,
}: FilterMenuProps<T>) {
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { hovered, hoverProps } = useHover();
  const selected = options.find((option) => option.value === value);

  function open() {
    trigger.current?.measureInWindow((x, y, width, height) =>
      setAnchor({ x, top: y, bottom: y + height, width }),
    );
  }

  function choose(next: T | null) {
    setAnchor(null);
    onChange(next);
  }

  const menuWidth = Math.max(MENU_MIN_WIDTH, anchor?.width ?? 0);
  const left = anchor ? Math.max(EDGE, Math.min(anchor.x, windowWidth - menuWidth - EDGE)) : 0;
  const menuHeight = Math.min(
    MENU_MAX_HEIGHT,
    options.reduce((sum, option) => sum + (option.detail ? ITEM_DETAIL_HEIGHT : ITEM_HEIGHT), ITEM_HEIGHT) +
      MENU_PADDING,
  );
  const below = anchor ? windowHeight - anchor.bottom - MENU_OFFSET - EDGE : 0;
  const above = anchor ? anchor.top - MENU_OFFSET - EDGE : 0;
  const openUp = below < menuHeight && above > below;
  const position = !anchor
    ? null
    : openUp
      ? { bottom: windowHeight - anchor.top + MENU_OFFSET, maxHeight: Math.min(MENU_MAX_HEIGHT, above) }
      : { top: anchor.bottom + MENU_OFFSET, maxHeight: Math.min(MENU_MAX_HEIGHT, below) };

  return (
    <>
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={selected ? `${label}: ${selected.label}` : label}
        accessibilityState={{ expanded: !!anchor }}
        onPress={open}
        {...hoverProps}
        style={[styles.trigger, hovered && styles.triggerHovered, selected && styles.triggerActive]}
        testID={testID}>
        <Text style={styles.triggerLabel} numberOfLines={1}>
          {selected?.label ?? label}
        </Text>
        <MaterialCommunityIcons name="chevron-down" size={16} color={colors.textMuted} />
      </Pressable>
      <Modal visible={!!anchor} transparent animationType="none" onRequestClose={() => setAnchor(null)}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setAnchor(null)}
          accessibilityLabel={label}
        />
        {anchor ? (
          <View style={[styles.menu, position, { left, width: menuWidth }]} accessibilityRole="menu">
            <ScrollView contentContainerStyle={styles.items}>
              <MenuItem
                label={allLabel}
                selected={value === null}
                onPress={() => choose(null)}
                testID={`${testID}-all`}
              />
              {options.map((option) => (
                <MenuItem
                  key={option.value}
                  label={option.label}
                  detail={option.detail}
                  selected={option.value === value}
                  onPress={() => choose(option.value)}
                  testID={`${testID}-${option.value}`}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

type MenuItemProps = {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
};

function MenuItem({ label, detail, selected, onPress, testID }: MenuItemProps) {
  const { hovered, hoverProps } = useHover();

  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ selected }}
      onPress={onPress}
      {...hoverProps}
      style={[
        styles.item,
        hovered && styles.itemHovered,
        selected && styles.itemSelectedBackground,
        selected && hovered && styles.itemSelectedHovered,
      ]}
      testID={testID}>
      <View style={styles.check}>
        {selected ? <MaterialCommunityIcons name="check" size={16} color={colors.accent} /> : null}
      </View>
      <View style={styles.itemText}>
        <Text style={[styles.itemLabel, selected && styles.itemSelected]} numberOfLines={1}>
          {label}
        </Text>
        {detail ? (
          <Text style={styles.itemDetail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.input,
    backgroundColor: colors.surface,
  },
  triggerHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  triggerActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentTint,
  },
  triggerLabel: {
    flexShrink: 1,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  menu: {
    position: 'absolute',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.popover,
    boxShadow: '0 12px 32px -16px rgba(0, 0, 0, 0.7)',
    overflow: 'hidden',
  },
  items: {
    padding: spacing.xs,
  },
  item: {
    minHeight: ITEM_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.sm,
  },
  itemHovered: {
    backgroundColor: colors.hover,
  },
  itemSelectedBackground: {
    backgroundColor: colors.accentTint,
  },
  itemSelectedHovered: {
    backgroundColor: colors.accentTintHovered,
  },
  check: {
    width: 16,
    alignItems: 'center',
  },
  itemText: {
    flex: 1,
  },
  itemLabel: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
  },
  itemDetail: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 12,
    opacity: 0.75,
  },
  itemSelected: {
    color: colors.text,
    fontFamily: fonts.medium,
  },
});
