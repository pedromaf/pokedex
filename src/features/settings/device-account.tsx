import { useQueryClient } from '@tanstack/react-query';
import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  chooseCopyFolder,
  deviceCopy,
  eraseDeviceData,
  saveDeviceCopy,
  stopDeviceCopy,
  subscribeDeviceCopy,
} from '@/data/device-data';
import { colors, fonts, spacing } from '@/theme';

function AutomaticCopy() {
  const { t } = useTranslation();
  const copy = useSyncExternalStore(subscribeDeviceCopy, deviceCopy);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.block}>
      <View style={styles.titles}>
        <Text style={styles.title}>{t('settings.account.copy.title')}</Text>
        <Text style={styles.hint}>{t('settings.account.copy.hint')}</Text>
      </View>
      {copy ? (
        <View style={styles.titles}>
          <Text style={styles.status} testID="device-copy-target">
            {t('settings.account.copy.target', { folder: copy.folder })}
          </Text>
          {copy.savedAt ? (
            <Text style={styles.hint}>
              {t('settings.account.copy.saved', { date: new Date(copy.savedAt).toLocaleString() })}
            </Text>
          ) : null}
          {copy.failed ? <Text style={styles.error}>{t('settings.account.copy.failed')}</Text> : null}
        </View>
      ) : (
        <Text style={styles.hint}>{t('settings.account.copy.off')}</Text>
      )}
      <View style={styles.row}>
        {copy ? (
          <>
            <Button
              label={t('settings.account.copy.now')}
              icon="content-save"
              onPress={() => void run(saveDeviceCopy)}
              disabled={busy}
            />
            <Button
              label={t('settings.account.copy.change')}
              variant="secondary"
              onPress={() => void run(chooseCopyFolder)}
              disabled={busy}
            />
            <Button label={t('settings.account.copy.stop')} variant="secondary" onPress={stopDeviceCopy} />
          </>
        ) : (
          <Button
            label={t('settings.account.copy.choose')}
            icon="folder-outline"
            onPress={() => void run(chooseCopyFolder)}
            disabled={busy}
          />
        )}
      </View>
    </View>
  );
}

function EraseData() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState<'done' | 'error' | null>(null);

  const erase = async () => {
    setConfirming(false);
    try {
      await eraseDeviceData();
      await queryClient.invalidateQueries();
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  return (
    <View style={styles.block}>
      <View style={styles.titles}>
        <Text style={styles.title}>{t('settings.account.erase.title')}</Text>
        <Text style={styles.hint}>{t('settings.account.erase.hint')}</Text>
      </View>
      {status ? (
        <Text style={status === 'done' ? styles.status : styles.error}>
          {t(`settings.account.erase.${status}`)}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Button
          label={t('settings.account.erase.action')}
          icon="delete-outline"
          variant="secondary"
          onPress={() => {
            setStatus(null);
            setConfirming(true);
          }}
        />
      </View>
      <ConfirmDialog
        visible={confirming}
        title={t('settings.account.erase.confirmTitle')}
        message={t('settings.account.erase.confirm')}
        confirmLabel={t('settings.account.erase.confirmAction')}
        onConfirm={() => void erase()}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}

export function DeviceAccount() {
  const { t } = useTranslation();

  return (
    <View style={styles.sections}>
      <View style={styles.titles}>
        <Text style={styles.title} testID="account-device">
          {t('settings.account.deviceTitle')}
        </Text>
        <Text style={styles.hint}>{t('settings.account.deviceHint')}</Text>
      </View>
      <View style={styles.divider} />
      <AutomaticCopy />
      <View style={styles.divider} />
      <EraseData />
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: spacing.lg,
  },
  block: {
    gap: spacing.md,
  },
  titles: {
    gap: spacing.xs,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
  },
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  status: {
    color: colors.caught,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  error: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.md,
  },
});
