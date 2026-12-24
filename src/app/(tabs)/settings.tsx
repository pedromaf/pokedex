import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Screen } from '@/components/screen';
import { AccountSection } from '@/features/settings/account-section';
import { AssetsSection } from '@/features/settings/assets-section';
import { BackupSection } from '@/features/settings/backup-section';
import { LanguageSection } from '@/features/settings/language-section';
import { LivingDexSection } from '@/features/settings/living-dex-section';
import { spacing } from '@/theme';

export default function SettingsScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.settings')} size="narrow">
      <ScrollView contentContainerStyle={styles.content}>
        <LivingDexSection />
        <AssetsSection />
        <BackupSection />
        <LanguageSection />
        <AccountSection />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
    paddingBottom: spacing.xxl,
  },
});
