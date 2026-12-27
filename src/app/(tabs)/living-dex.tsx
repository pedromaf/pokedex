import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/screen';
import { LivingDexView } from '@/features/living-dex/living-dex-view';

export default function LivingDexScreen() {
  const { t } = useTranslation();

  return (
    <Screen documentTitle={t('tabs.livingDex')} flush>
      <LivingDexView />
    </Screen>
  );
}
