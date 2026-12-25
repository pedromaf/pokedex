import { type ComponentRef, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { useDragApi } from './drag-context';

type SideSwitchProps = {
  labels: [string, string];
  active: number;
  onSelect: (groupIndex: number) => void;
};

export function SideSwitch({ labels, active, onSelect }: SideSwitchProps) {
  const { t } = useTranslation();

  return (
    <View
      style={styles.container}
      accessibilityRole="tablist"
      accessibilityLabel={t('boxes.connect.sides')}
      testID="side-switch">
      {labels.map((label, index) => (
        <Side key={index} index={index} label={label} selected={active === index} onSelect={onSelect} />
      ))}
    </View>
  );
}

type SideProps = {
  index: number;
  label: string;
  selected: boolean;
  onSelect: (groupIndex: number) => void;
};

function Side({ index, label, selected, onSelect }: SideProps) {
  const drag = useDragApi();
  const ref = useRef<ComponentRef<typeof View>>(null);

  useEffect(
    () => drag.registerFlipZone(`side-${index}`, { ref, onFlip: () => onSelect(index) }),
    [drag, index, onSelect],
  );

  return (
    <View ref={ref} collapsable={false} style={styles.side}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        onPress={() => onSelect(index)}
        style={[styles.option, selected && styles.selected]}
        testID={`side-switch-${index}`}>
        <Text style={[styles.label, selected && styles.selectedLabel]} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.sm,
    padding: 2,
    marginBottom: spacing.sm,
  },
  side: {
    flex: 1,
  },
  option: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    borderRadius: radius.sm - 2,
  },
  selected: {
    backgroundColor: colors.border,
  },
  label: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  selectedLabel: {
    color: colors.text,
  },
});
