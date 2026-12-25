import { type TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { type DraftDiff } from '@/domain/sandbox';
import { colors, radius, spacing, useLayout } from '@/theme';

type SandboxBarProps = {
  name: string;
  diff: DraftDiff | null;
  busy: boolean;
  onApply: () => void;
  onSort: () => void;
  onExit: () => void;
  onDiscard: () => void;
};

export function describeChanges(diff: DraftDiff, t: TFunction): string {
  const parts = [];
  if (diff.moved > 0) parts.push(t('boxes.sandbox.changes.pokemon', { count: diff.moved }));
  if (diff.boxesMoved > 0) parts.push(t('boxes.sandbox.changes.boxes', { count: diff.boxesMoved }));
  return parts.join(t('boxes.sandbox.changes.and'));
}

export function SandboxBar({ name, diff, busy, onApply, onSort, onExit, onDiscard }: SandboxBarProps) {
  const { t } = useTranslation();
  const { desktop } = useLayout();
  const changed = diff !== null && (diff.moved > 0 || diff.boxesMoved > 0);
  const action = !desktop && styles.actionPhone;

  return (
    <View style={styles.bar} testID="sandbox-bar">
      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={styles.badge}>{t('boxes.sandbox.label')}</Text>
          <Text style={styles.name} numberOfLines={1} testID="sandbox-name">
            {name}
          </Text>
        </View>
        <Text style={styles.summary} numberOfLines={2} testID="sandbox-summary">
          {changed ? describeChanges(diff, t) : t('boxes.sandbox.noChanges')}
          {' · '}
          {t('boxes.sandbox.hint')}
        </Text>
      </View>
      <View style={[styles.actions, !desktop && styles.actionsPhone]}>
        <View style={action}>
          <Button
            label={t('boxes.sandbox.exit')}
            variant="secondary"
            onPress={onExit}
            testID="sandbox-exit"
          />
        </View>
        <View style={action}>
          <Button
            label={t('boxes.sandbox.sort.button')}
            variant="secondary"
            onPress={onSort}
            disabled={busy}
            testID="sandbox-sort"
          />
        </View>
        <View style={action}>
          <Button
            label={t('boxes.sandbox.discard')}
            variant="secondary"
            onPress={onDiscard}
            disabled={busy}
            testID="sandbox-discard"
          />
        </View>
        <View style={action}>
          <Button
            label={t('boxes.sandbox.apply')}
            onPress={onApply}
            disabled={busy || !changed}
            testID="sandbox-apply"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.sandbox,
    backgroundColor: colors.sandboxTint,
  },
  info: {
    flex: 1,
    minWidth: 220,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badge: {
    color: colors.text,
    backgroundColor: colors.sandbox,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    overflow: 'hidden',
  },
  name: {
    flexShrink: 1,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  summary: {
    color: colors.textMuted,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionsPhone: {
    flexBasis: '100%',
    flexWrap: 'wrap',
  },
  actionPhone: {
    flexGrow: 1,
  },
});
