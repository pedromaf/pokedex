import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { normalizeServerUrl, serverUrl, setServerUrl } from '@/data/server-url';
import { colors, fonts, spacing } from '@/theme';

import { SyncPanel } from './sync-panel';

type ServerStatus = 'idle' | 'saved' | 'invalid';

export function DeviceAccount() {
  const { t } = useTranslation();
  const [address, setAddress] = useState(serverUrl);
  const [status, setStatus] = useState<ServerStatus>('idle');

  const save = (): boolean => {
    const normalized = normalizeServerUrl(address);
    if (!normalized) {
      setStatus('invalid');
      return false;
    }
    setServerUrl(normalized);
    setAddress(normalized);
    setStatus('saved');
    return true;
  };

  const message = status === 'idle' ? null : t(`settings.account.server.${status}`);

  return (
    <View style={styles.block}>
      <View style={styles.titles}>
        <Text style={styles.title} testID="account-device">
          {t('settings.account.deviceTitle')}
        </Text>
        <Text style={styles.hint}>{t('settings.account.deviceHint')}</Text>
      </View>
      <TextField
        label={t('settings.account.server.label')}
        value={address}
        onChangeText={(value) => {
          setAddress(value);
          setStatus('idle');
        }}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="192.168.0.10:54321"
        error={status === 'invalid' ? t('settings.account.server.invalid') : undefined}
      />
      <Text style={styles.hint}>{t('settings.account.server.hint')}</Text>
      {message && status !== 'invalid' ? <Text style={styles.success}>{message}</Text> : null}
      <View style={styles.row}>
        <Button label={t('settings.account.server.save')} onPress={save} variant="secondary" />
      </View>
      <View style={styles.divider} />
      <SyncPanel />
    </View>
  );
}

const styles = StyleSheet.create({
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
  success: {
    color: colors.caught,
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
    gap: spacing.sm,
  },
});
