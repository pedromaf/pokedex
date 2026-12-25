import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentRef, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { useDragApi, useDragState } from './drag-context';

export const TRASH_ZONE_ID = 'trash';

export function TrashZone({ desktop }: { desktop: boolean }) {
  const { t } = useTranslation();
  const drag = useDragApi();
  const { item, hover } = useDragState();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const visible = item?.type === 'pokemon';
  const over = visible && hover?.zoneId === TRASH_ZONE_ID;

  useEffect(
    () => drag.registerZone(TRASH_ZONE_ID, { ref, columns: 1, rows: 1, accepts: ['pokemon'], priority: 1 }),
    [drag],
  );

  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      accessibilityElementsHidden={!visible}
      accessibilityLabel={t('boxes.trash')}
      style={[
        styles.zone,
        desktop ? styles.desktop : styles.phone,
        !visible && styles.hidden,
        over && styles.over,
      ]}
      testID="trash-zone">
      {visible ? (
        <MaterialCommunityIcons
          name="trash-can-outline"
          size={24}
          color={over ? colors.onAccent : colors.accent}
        />
      ) : null}
      {desktop ? null : <Text style={[styles.label, over && styles.labelOver]}>{t('boxes.trash')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  zone: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.accent,
    backgroundColor: colors.surfaceRaised,
  },
  desktop: {
    right: spacing.md,
    bottom: spacing.md,
    width: 56,
    paddingHorizontal: 0,
  },
  phone: {
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.md,
  },
  hidden: {
    opacity: 0,
  },
  over: {
    borderStyle: 'solid',
    backgroundColor: colors.accentFill,
  },
  label: {
    color: colors.accent,
    fontSize: 14,
    fontWeight: '600',
  },
  labelOver: {
    color: colors.onAccent,
  },
});
