import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/screen';
import { DashboardView } from '@/features/dashboard/dashboard-view';

export default function DashboardScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.dashboard')} subtitle={t('dashboard.subtitle')} scroll>
      <DashboardView />
    </Screen>
  );
}
