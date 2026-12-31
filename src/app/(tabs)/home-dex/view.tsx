import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Breadcrumb } from '@/components/breadcrumb';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen, ScreenHeader } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { saveGameGroups } from '@/domain/catalog';
import { type HomeDexId, mergeSharedGroups, NATIONAL_DEX, parseHomeDexId } from '@/domain/home-dex';
import { HomeDexView } from '@/features/home-dex/home-dex-view';

const BACK = '/home-dex';

export default function HomeDexScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string }>();
  const dexId = parseHomeDexId(params.id);
  const catalog = useCatalog();

  if (dexId === NATIONAL_DEX)
    return (
      <DexPage
        dexId={dexId}
        title={t('homeDex.national')}
        documentTitle={t('homeDex.national')}
        subtitle={t('homeDex.nationalHint')}
        originName={null}
      />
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

  const group = mergeSharedGroups(saveGameGroups(catalog.data)).find((candidate) =>
    candidate.pokedexes.some((dex) => dex.id === dexId),
  );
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
    <DexPage
      dexId={dexId}
      title={dex.name}
      documentTitle={`${dex.name} · ${group.name}`}
      subtitle={subtitle}
      originName={group.name}
    />
  );
}

type DexPageProps = {
  dexId: HomeDexId;
  title: string;
  documentTitle: string;
  subtitle: string;
  originName: string | null;
};

function DexPage({ dexId, title, documentTitle, subtitle, originName }: DexPageProps) {
  const { t } = useTranslation();
  const { record } = useLocalSearchParams<{ record?: string }>();
  const back = record ? `${BACK}?record=${record}` : BACK;
  const header = (
    <>
      <Breadcrumb
        trail={[{ label: t('tabs.homeDex'), href: back }]}
        current={title}
        testID="home-dex-breadcrumb"
      />
      <ScreenHeader title={title} subtitle={subtitle} />
    </>
  );

  return (
    <Screen documentTitle={documentTitle} flush>
      <HomeDexView key={dexId} dexId={dexId} originName={originName} header={header} />
    </Screen>
  );
}
