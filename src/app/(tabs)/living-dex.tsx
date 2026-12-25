import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/screen';
import { LivingDexView } from '@/features/living-dex/living-dex-view';

export default function LivingDexScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.livingDex')} subtitle={t('livingDex.homeOnly')}>
      <LivingDexView />
    </Screen>
  );
}
