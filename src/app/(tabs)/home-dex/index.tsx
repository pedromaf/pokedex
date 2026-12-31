import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/screen';
import { HomeDexList } from '@/features/home-dex/home-dex-list';

export default function HomeDexListScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.homeDex')} subtitle={t('homeDex.subtitle')} scroll>
      <HomeDexList />
    </Screen>
  );
}
