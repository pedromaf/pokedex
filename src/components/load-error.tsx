import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

import { Button } from './button';

export function LoadError() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  return (
    <View style={styles.container} testID="load-error">
      <Text style={styles.message}>{t('common.loadError')}</Text>
      <View>
        <Button
          label={t('fallback.retry')}
          variant="secondary"
          onPress={() => queryClient.refetchQueries({ predicate: (query) => query.state.status === 'error' })}
          testID="load-error-retry"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  message: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 16,
    textAlign: 'center',
  },
});
