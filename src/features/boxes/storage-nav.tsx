import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Tabs } from '@/components/tabs';
import { type Connection as StorageKind } from '@/domain/transfer';
import { spacing } from '@/theme';

export const STORAGE_KINDS: readonly StorageKind[] = ['home', 'bank'];

export function storageHref(kind: StorageKind) {
  return kind === 'home' ? ('/storage/home' as const) : ('/storage/bank' as const);
}

export function StorageNav({ kind }: { kind: StorageKind }) {
  const { t } = useTranslation();

  return (
    <Tabs
      items={STORAGE_KINDS.map((option) => ({
        value: option,
        label: t(option === 'home' ? 'boxes.home' : 'boxes.bank'),
        testID: `storage-nav-${option}`,
      }))}
      value={kind}
      onChange={(option) => {
        if (option !== kind) router.replace(storageHref(option));
      }}
      style={styles.nav}
    />
  );
}

const styles = StyleSheet.create({
  nav: {
    marginBottom: spacing.md,
  },
});
