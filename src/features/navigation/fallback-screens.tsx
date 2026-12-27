import { type ErrorBoundaryProps, router } from 'expo-router';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { useDocumentTitle } from '@/components/use-document-title';
import { colors, fonts, radius, spacing } from '@/theme';

export function NotFoundScreen() {
  const { t } = useTranslation();
  useDocumentTitle(t('fallback.notFoundTitle'));

  return (
    <Fallback
      title={t('fallback.notFoundTitle')}
      message={t('fallback.notFoundMessage')}
      actions={
        <Button label={t('fallback.goHome')} onPress={() => router.replace('/')} testID="fallback-home" />
      }
    />
  );
}

export function RouteErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();

  return (
    <Fallback
      title={t('fallback.errorTitle')}
      message={t('fallback.errorMessage')}
      detail={error.message}
      actions={
        <>
          <Button label={t('fallback.retry')} onPress={retry} testID="fallback-retry" />
          <Button label={t('fallback.goHome')} variant="secondary" onPress={() => router.replace('/')} />
        </>
      }
    />
  );
}

function Fallback({
  title,
  message,
  detail,
  actions,
}: {
  title: string;
  message: string;
  detail?: string;
  actions: ReactNode;
}) {
  return (
    <View style={styles.container} testID="fallback-screen">
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        {detail ? (
          <Text style={styles.detail} numberOfLines={4}>
            {detail}
          </Text>
        ) : null}
        <View style={styles.actions}>{actions}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 26,
  },
  message: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
  },
  detail: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: 'monospace',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
