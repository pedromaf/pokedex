import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';

export default function GamesScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.games')}>
      <EmptyState message={t('common.comingSoon')} />
    </Screen>
  );
}
