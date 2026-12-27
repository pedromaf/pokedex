import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Section } from '@/components/section';
import { type BackupSummary, exportBackup, readBackup, useImportBackup } from '@/data/backup';
import { type Json } from '@/data/database.types';
import { colors, fonts, spacing } from '@/theme';

import { backupFilesSupported, pickTextFile, saveTextFile } from './backup-file';

type Pending = { backup: Json; summary: BackupSummary };

type Status = { tone: 'ok' | 'error'; message: string } | null;

export function BackupSection() {
  const { t } = useTranslation();
  const importBackup = useImportBackup();
  const [exporting, setExporting] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [status, setStatus] = useState<Status>(null);

  async function runExport() {
    setExporting(true);
    setStatus(null);
    try {
      const backup = await exportBackup();
      const date = new Date().toISOString().slice(0, 10);
      saveTextFile(`pokedex-backup-${date}.json`, JSON.stringify(backup, null, 2));
      setStatus({ tone: 'ok', message: t('settings.backup.exported') });
    } catch {
      setStatus({ tone: 'error', message: t('settings.backup.exportError') });
    } finally {
      setExporting(false);
    }
  }

  async function chooseFile() {
    setStatus(null);
    const text = await pickTextFile();
    if (text === null) return;
    const parsed = readBackup(text);
    if (parsed) setPending(parsed);
    else setStatus({ tone: 'error', message: t('settings.backup.invalid') });
  }

  function runImport(backup: Json) {
    setPending(null);
    importBackup.mutate(backup, {
      onSuccess: (summary) => setStatus({ tone: 'ok', message: t('settings.backup.imported', summary) }),
      onError: () => setStatus({ tone: 'error', message: t('settings.backup.importError') }),
    });
  }

  return (
    <Section
      title={t('settings.backup.title')}
      icon="database-export-outline"
      description={t('settings.backup.intro')}>
      {backupFilesSupported ? (
        <View style={styles.actions}>
          <Button
            label={t('settings.backup.export')}
            variant="secondary"
            icon="download"
            onPress={() => void runExport()}
            disabled={exporting}
            testID="backup-export"
          />
          <Button
            label={t('settings.backup.import')}
            variant="secondary"
            icon="upload"
            onPress={() => void chooseFile()}
            disabled={importBackup.isPending}
            testID="backup-import"
          />
        </View>
      ) : (
        <Text style={styles.hint}>{t('settings.backup.webOnly')}</Text>
      )}
      {importBackup.isPending ? <Text style={styles.hint}>{t('settings.backup.importing')}</Text> : null}
      {status ? (
        <Text style={status.tone === 'ok' ? styles.ok : styles.error} testID="backup-status">
          {status.message}
        </Text>
      ) : null}
      <ConfirmDialog
        visible={pending !== null}
        title={t('settings.backup.confirmTitle')}
        message={t('settings.backup.confirmMessage', pending?.summary ?? { saves: 0, pokemon: 0 })}
        confirmLabel={t('settings.backup.confirm')}
        onConfirm={() => {
          if (pending) runImport(pending.backup);
        }}
        onCancel={() => setPending(null)}
      />
    </Section>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  hint: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  ok: {
    color: colors.caught,
    fontFamily: fonts.medium,
  },
  error: {
    color: colors.accent,
    fontFamily: fonts.medium,
  },
});
