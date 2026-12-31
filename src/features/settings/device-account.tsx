import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, spacing } from '@/theme';

export function DeviceAccount() {
  const { t } = useTranslation();

  return (
    <View style={styles.block}>
      <Text style={styles.title} testID="account-device">
        {t('settings.account.deviceTitle')}
      </Text>
      <Text style={styles.hint}>{t('settings.account.deviceHint')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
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
});
