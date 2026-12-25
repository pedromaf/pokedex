import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentRef, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import { type BoxTab } from '@/domain/box-workspace';
import { colors, radius, spacing } from '@/theme';

import { useDragApi } from './drag-context';

export type StripTab = {
  groupIndex: number;
  tab: BoxTab;
  label: string;
  active: boolean;
};

export type StripAction = {
  glyph: string;
  label: string;
  disabled?: boolean;
  active?: boolean;
  onPress: () => void;
  testID: string;
};

type BoxTabStripProps = {
  tabs: StripTab[];
  actions: StripAction[];
  canClose: boolean;
  onActivate: (groupIndex: number, tabId: string) => void;
  onClose: (groupIndex: number, tabId: string) => void;
};

export function BoxTabStrip({ tabs, actions, canClose, onActivate, onClose }: BoxTabStripProps) {
  return (
    <View style={styles.strip}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist">
        {tabs.map((entry) => (
          <TabItem
            key={entry.tab.id}
            entry={entry}
            closable={canClose}
            onActivate={onActivate}
            onClose={onClose}
          />
        ))}
      </ScrollView>
      <View style={styles.actions}>
        {actions.map((action) => (
          <ActionButton key={action.testID} action={action} />
        ))}
      </View>
    </View>
  );
}

type TabItemProps = {
  entry: StripTab;
  closable: boolean;
  onActivate: (groupIndex: number, tabId: string) => void;
  onClose: (groupIndex: number, tabId: string) => void;
};

function TabItem({ entry, closable, onActivate, onClose }: TabItemProps) {
  const { t } = useTranslation();
  const { hovered, hoverProps } = useHover();
  const { tab, groupIndex, label, active } = entry;
  const drag = useDragApi();
  const ref = useRef<ComponentRef<typeof View>>(null);

  useEffect(
    () => drag.registerFlipZone(`tab-${tab.id}`, { ref, onFlip: () => onActivate(groupIndex, tab.id) }),
    [drag, groupIndex, onActivate, tab.id],
  );

  return (
    <View ref={ref} collapsable={false}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={label}
        onPress={() => onActivate(groupIndex, tab.id)}
        {...hoverProps}
        style={[styles.tab, hovered && styles.tabHovered, active && styles.tabActive]}
        testID={`box-tab-${tab.id}`}>
        <View style={[styles.tabMarker, active && styles.tabMarkerActive]} />
        <MaterialCommunityIcons
          name={tab.mode === 'overview' ? 'view-grid-outline' : 'package-variant-closed'}
          size={15}
          color={active ? colors.accent : colors.textMuted}
        />
        <Text style={[styles.tabLabel, active && styles.tabLabelActive]} numberOfLines={1}>
          {label}
        </Text>
        {closable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('boxes.tabs.close', { name: label })}
            hitSlop={6}
            onPress={() => onClose(groupIndex, tab.id)}
            style={[styles.close, !(hovered || active) && styles.closeIdle]}
            testID={`box-tab-close-${tab.id}`}>
            <Text style={styles.closeGlyph}>×</Text>
          </Pressable>
        ) : (
          <View style={styles.close} />
        )}
      </Pressable>
    </View>
  );
}

function ActionButton({ action }: { action: StripAction }) {
  const { hovered, hoverProps } = useHover();
  const titleRef = useWebTitle(action.label);

  return (
    <Pressable
      ref={titleRef}
      accessibilityRole="button"
      accessibilityLabel={action.label}
      accessibilityState={{ disabled: action.disabled, selected: action.active }}
      disabled={action.disabled}
      onPress={action.onPress}
      {...hoverProps}
      style={[
        styles.action,
        hovered && !action.disabled && styles.actionHovered,
        action.active && styles.actionActive,
        action.disabled && styles.disabled,
      ]}
      testID={action.testID}>
      <Text style={[styles.actionGlyph, action.active && styles.actionGlyphActive]}>{action.glyph}</Text>
    </Pressable>
  );
}

const TAB_MIN_WIDTH = 120;
const TAB_MAX_WIDTH = 220;

const styles = StyleSheet.create({
  strip: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
  },
  tabsScroll: {
    flex: 1,
    flexGrow: 1,
  },
  tabs: {
    flexDirection: 'row',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minWidth: TAB_MIN_WIDTH,
    maxWidth: TAB_MAX_WIDTH,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs + 2,
    height: 38,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
  },
  tabHovered: {
    backgroundColor: colors.surface,
  },
  tabActive: {
    backgroundColor: colors.surface,
  },
  tabMarker: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 2,
  },
  tabMarkerActive: {
    backgroundColor: colors.accent,
  },
  tabLabel: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  tabLabelActive: {
    color: colors.text,
  },
  close: {
    width: 22,
    height: 22,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIdle: {
    opacity: 0,
  },
  closeGlyph: {
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    gap: 2,
  },
  action: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionHovered: {
    backgroundColor: colors.surfaceRaised,
  },
  actionActive: {
    backgroundColor: colors.accentTint,
  },
  actionGlyphActive: {
    color: colors.accent,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.35,
  },
  actionGlyph: {
    color: colors.text,
    fontSize: 18,
    lineHeight: 20,
  },
});
