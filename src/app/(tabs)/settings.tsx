import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/screen';
import { AccountSection } from '@/features/settings/account-section';
import { AssetsSection } from '@/features/settings/assets-section';
import { BackupSection } from '@/features/settings/backup-section';
import { LanguageSection } from '@/features/settings/language-section';
import { LivingDexSection } from '@/features/settings/living-dex-section';
import { SaveDexSection } from '@/features/settings/save-dex-section';
import { spacing } from '@/theme';

export default function SettingsScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.settings')} subtitle={t('settings.subtitle')} size="narrow" scroll>
      <View style={styles.content}>
        <LivingDexSection />
        <SaveDexSection />
        <AssetsSection />
        <BackupSection />
        <LanguageSection />
        <AccountSection />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
});
