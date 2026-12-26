import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { NATIONAL_DEX, parseHomeDexId } from '@/domain/home-dex';
import { HomeDexView } from '@/features/home-dex/home-dex-view';

const BACK = '/home-dex';

export default function HomeDexScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string }>();
  const dexId = parseHomeDexId(params.id);
  const catalog = useCatalog();

  if (dexId === NATIONAL_DEX)
    return (
      <Screen title={t('homeDex.national')} subtitle={t('homeDex.nationalHint')} backTo={BACK}>
        <HomeDexView key={dexId} dexId={dexId} originName={null} />
      </Screen>
    );

  if (catalog.error)
    return (
      <Screen backTo={BACK}>
        <LoadError />
      </Screen>
    );
  if (!catalog.data)
    return (
      <Screen backTo={BACK}>
        <LoadingState />
      </Screen>
    );

  const group = catalog.data.find((candidate) => candidate.pokedexes.some((dex) => dex.id === dexId));
  const dex = group?.pokedexes.find((candidate) => candidate.id === dexId);
  if (dexId === null || !group || !dex)
    return (
      <Screen title={t('tabs.homeDex')} backTo={BACK}>
        <EmptyState
          message={t('homeDex.notFound')}
          action={{ label: t('homeDex.backToList'), onPress: () => router.navigate(BACK) }}
        />
      </Screen>
    );

  const subtitle = dex.dlcName ? `${group.name} · ${t('homeDex.dlc', { name: dex.dlcName })}` : group.name;
  return (
    <Screen title={dex.name} documentTitle={`${dex.name} · ${group.name}`} subtitle={subtitle} backTo={BACK}>
      <HomeDexView key={dexId} dexId={dexId} originName={group.name} />
    </Screen>
  );
}
