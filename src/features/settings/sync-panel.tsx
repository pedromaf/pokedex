import { type Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { TextField } from '@/components/text-field';
import {
  downloadFromServer,
  lastSyncAt,
  readSyncSides,
  syncClient,
  type SyncSides,
  uploadToServer,
} from '@/data/sync/client';
import { backupSummary, isEmptySummary, planSync, type SyncSummary } from '@/data/sync/plan';
import { colors, fonts, spacing } from '@/theme';

type Direction = 'upload' | 'download';

type Comparison = SyncSides & { deviceSummary: SyncSummary; serverSummary: SyncSummary };

function useSyncSession() {
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const client = syncClient();
    void client.auth.getSession().then(({ data }) => setSession(data.session));
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => subscription.unsubscribe();
  }, []);
  return session;
}

function SignInForm() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const signIn = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const { error } = await syncClient().auth.signInWithPassword({ email: email.trim(), password });
      if (error) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.block}>
      <TextField
        label={t('settings.account.sync.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label={t('settings.account.sync.password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
      />
      {failed ? <Text style={styles.error}>{t('settings.account.sync.signInError')}</Text> : null}
      <View style={styles.row}>
        <Button
          label={t('settings.account.sync.signIn')}
          icon="login"
          onPress={() => void signIn()}
          disabled={busy || email.trim() === '' || password === ''}
        />
      </View>
    </View>
  );
}

function Summary({ label, summary }: { label: string; summary: SyncSummary }) {
  const { t } = useTranslation();
  return (
    <View style={styles.summary}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.hint}>{t('settings.account.sync.summary', summary)}</Text>
    </View>
  );
}

export function SyncPanel() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const session = useSyncSession();
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [status, setStatus] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [pending, setPending] = useState<Direction | null>(null);
  const [lastSync, setLastSync] = useState(lastSyncAt);

  if (!session) {
    return (
      <View style={styles.block}>
        <Text style={styles.title}>{t('settings.account.sync.title')}</Text>
        <Text style={styles.hint}>{t('settings.account.sync.intro')}</Text>
        <SignInForm />
      </View>
    );
  }

  const compare = async () => {
    setStatus('working');
    try {
      const sides = await readSyncSides();
      setComparison({
        ...sides,
        deviceSummary: backupSummary(sides.device),
        serverSummary: backupSummary(sides.server),
      });
      setStatus('idle');
    } catch {
      setStatus('error');
    }
  };

  const run = async (direction: Direction) => {
    if (!comparison) return;
    setPending(null);
    setStatus('working');
    try {
      if (direction === 'upload') await uploadToServer(comparison.device);
      else {
        await downloadFromServer(comparison.server);
        await queryClient.invalidateQueries();
      }
      setLastSync(lastSyncAt());
      setComparison(null);
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  const plan = comparison ? planSync(comparison.deviceSummary, comparison.serverSummary) : null;
  const ask = (direction: Direction) => {
    if (!comparison) return;
    const overwritten = direction === 'upload' ? comparison.serverSummary : comparison.deviceSummary;
    if (isEmptySummary(overwritten)) void run(direction);
    else setPending(direction);
  };

  return (
    <View style={styles.block}>
      <Text style={styles.title}>{t('settings.account.sync.title')}</Text>
      <Text style={styles.hint}>
        {t('settings.account.sync.signedInAs', { email: session.user.email ?? '' })}
        {lastSync
          ? ` · ${t('settings.account.sync.lastSync', { date: new Date(lastSync).toLocaleString() })}`
          : ''}
      </Text>
      {comparison ? (
        <View style={styles.block}>
          <Summary label={t('settings.account.sync.device')} summary={comparison.deviceSummary} />
          <Summary label={t('settings.account.sync.server')} summary={comparison.serverSummary} />
          <Text style={styles.hint}>{t(`settings.account.sync.plan.${plan ?? 'nothing'}`)}</Text>
        </View>
      ) : null}
      {status === 'done' ? <Text style={styles.success}>{t('settings.account.sync.done')}</Text> : null}
      {status === 'error' ? <Text style={styles.error}>{t('settings.account.sync.error')}</Text> : null}
      <View style={styles.row}>
        {comparison && plan !== 'nothing' && plan !== 'download' ? (
          <Button
            label={t('settings.account.sync.upload')}
            icon="cloud-upload-outline"
            onPress={() => ask('upload')}
            disabled={status === 'working'}
          />
        ) : null}
        {comparison && plan !== 'nothing' && plan !== 'upload' ? (
          <Button
            label={t('settings.account.sync.download')}
            icon="cloud-download-outline"
            variant={plan === 'choose' ? 'secondary' : undefined}
            onPress={() => ask('download')}
            disabled={status === 'working'}
          />
        ) : null}
        {comparison ? null : (
          <Button
            label={t('settings.account.sync.compare')}
            icon="sync"
            onPress={() => void compare()}
            disabled={status === 'working'}
          />
        )}
        <Button
          label={t('settings.account.signOut')}
          icon="logout"
          variant="secondary"
          onPress={() => void syncClient().auth.signOut()}
          disabled={status === 'working'}
        />
      </View>
      <ConfirmDialog
        visible={pending !== null}
        title={t('settings.account.sync.confirmTitle')}
        message={t(
          pending === 'upload'
            ? 'settings.account.sync.confirmUpload'
            : 'settings.account.sync.confirmDownload',
        )}
        confirmLabel={t('settings.account.sync.confirm')}
        onConfirm={() => pending && void run(pending)}
        onCancel={() => setPending(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: spacing.md,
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
  summary: {
    gap: 2,
  },
  summaryLabel: {
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  success: {
    color: colors.caught,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  error: {
    color: colors.accent,
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
