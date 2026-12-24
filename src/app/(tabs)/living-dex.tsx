import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function LivingDexScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.livingDex')}>
      <EmptyState message={t('common.comingSoon')} />
    </Screen>
  );
}
