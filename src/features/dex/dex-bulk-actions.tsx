import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { useHover } from '@/components/use-hover';
import { useWebTitle } from '@/components/use-web-title';
import {
  BULK_ACTIONS,
  type BulkAction,
  bulkProgress,
  type DexEntry,
  type DexMode,
  type BulkResult,
  type FormChange,
  MIRROR_ACTIONS,
  type MirrorAction,
  mirrorProgress,
  type ProgressMap,
} from '@/domain/dex';
import { colors, radius, spacing } from '@/theme';

type DexBulkActionsProps = {
  entries: readonly DexEntry[];
  progress: ProgressMap;
  mode: DexMode;
  stored?: ProgressMap;
  onApply: (changes: FormChange[]) => void;
};

type Action = BulkAction | MirrorAction;

type Group = {
  icon: 'eye-outline' | 'pokeball' | 'archive-outline';
  tint: string;
  actions: [Action, Action];
};

const groups: Group[] = [
  { icon: 'eye-outline', tint: colors.textMuted, actions: ['markSeen', 'unmarkSeen'] },
  { icon: 'pokeball', tint: colors.caught, actions: ['markCaught', 'unmarkCaught'] },
];

const mirrorGroup: Group = {
  icon: 'archive-outline',
  tint: colors.accent,
  actions: ['mirrorAdd', 'mirrorExact'],
};

const glyphs: Record<Action, 'plus' | 'minus' | 'equal'> = {
  markSeen: 'plus',
  unmarkSeen: 'minus',
  markCaught: 'plus',
  unmarkCaught: 'minus',
  mirrorAdd: 'plus',
  mirrorExact: 'equal',
};

export function DexBulkActions({ entries, progress, mode, stored, onApply }: DexBulkActionsProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Action | null>(null);
  const list = t(`dex.bulk.lists.${mode}`);
  const results = new Map<Action, BulkResult>(
    BULK_ACTIONS.map((action) => [action, bulkProgress(entries, progress, mode, action)]),
  );
  if (stored)
    for (const action of MIRROR_ACTIONS)
      results.set(action, mirrorProgress(entries, progress, stored, mode, action));
  const pendingResult = pending ? (results.get(pending) ?? null) : null;
  const shown = stored ? [...groups, mirrorGroup] : groups;

  return (
    <View style={styles.row}>
      {shown.map((group) => (
        <View key={group.icon} style={styles.group}>
          <View style={styles.groupIcon}>
            <MaterialCommunityIcons name={group.icon} size={18} color={group.tint} />
          </View>
          {group.actions.map((action) => {
            const result = results.get(action) ?? { changes: [], species: 0 };
            return (
              <BulkButton
                key={action}
                action={action}
                label={t('dex.bulk.button', {
                  action: t(`dex.bulk.actions.${action}`),
                  count: result.species,
                  list,
                })}
                disabled={result.species === 0}
                onPress={() => setPending(action)}
              />
            );
          })}
        </View>
      ))}
      <ConfirmDialog
        visible={pendingResult !== null}
        title={pending ? t(`dex.bulk.actions.${pending}`) : ''}
        message={
          pending && pendingResult
            ? t(`dex.bulk.confirm.${pending}`, { count: pendingResult.species, list })
            : ''
        }
        confirmLabel={t('dex.bulk.apply')}
        onConfirm={() => {
          if (pendingResult) onApply(pendingResult.changes);
          setPending(null);
        }}
        onCancel={() => setPending(null)}
      />
    </View>
  );
}

type BulkButtonProps = {
  action: Action;
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function BulkButton({ action, label, disabled, onPress }: BulkButtonProps) {
  const ref = useWebTitle(label);
  const { hovered, hoverProps } = useHover();
  const color = disabled ? colors.textMuted : colors.text;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={`dex-bulk-${action}`}
      {...hoverProps}
      style={({ pressed }) => [
        styles.button,
        hovered && !disabled && styles.hovered,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <MaterialCommunityIcons name={glyphs[action]} size={18} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  groupIcon: {
    width: 30,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: colors.border,
  },
  button: {
    width: 34,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hovered: {
    backgroundColor: colors.hover,
  },
  disabled: {
    opacity: 0.35,
  },
  pressed: {
    opacity: 0.7,
  },
});
