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
  type FormChange,
  type ProgressMap,
} from '@/domain/dex';
import { colors, radius } from '@/theme';

type DexBulkActionsProps = {
  entries: readonly DexEntry[];
  progress: ProgressMap;
  mode: DexMode;
  onApply: (changes: FormChange[]) => void;
};

const icons: Record<BulkAction, { icon: 'eye' | 'pokeball'; badge: 'plus' | 'minus' }> = {
  markSeen: { icon: 'eye', badge: 'plus' },
  unmarkSeen: { icon: 'eye', badge: 'minus' },
  markCaught: { icon: 'pokeball', badge: 'plus' },
  unmarkCaught: { icon: 'pokeball', badge: 'minus' },
};

export function DexBulkActions({ entries, progress, mode, onApply }: DexBulkActionsProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<BulkAction | null>(null);
  const list = t(`dex.bulk.lists.${mode}`);
  const results = BULK_ACTIONS.map((action) => bulkProgress(entries, progress, mode, action));
  const pendingResult = pending ? results[BULK_ACTIONS.indexOf(pending)] : null;

  return (
    <View style={styles.row}>
      {BULK_ACTIONS.map((action, index) => (
        <BulkButton
          key={action}
          action={action}
          label={t('dex.bulk.button', {
            action: t(`dex.bulk.actions.${action}`),
            count: results[index].species,
            list,
          })}
          disabled={results[index].species === 0}
          onPress={() => setPending(action)}
        />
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
  action: BulkAction;
  label: string;
  disabled: boolean;
  onPress: () => void;
};

function BulkButton({ action, label, disabled, onPress }: BulkButtonProps) {
  const ref = useWebTitle(label);
  const { hovered, hoverProps } = useHover();
  const { icon, badge } = icons[action];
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
      <View style={styles.icon}>
        <MaterialCommunityIcons name={icon} size={17} color={color} />
        <View style={styles.badge}>
          <MaterialCommunityIcons name={badge} size={9} color={color} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  button: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  hovered: {
    borderColor: colors.textMuted,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
  icon: {
    width: 24,
    height: 22,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
  },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
});
