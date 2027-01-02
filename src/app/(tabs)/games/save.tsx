import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Breadcrumb } from '@/components/breadcrumb';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { TabList, Tabs } from '@/components/tabs';
import { useCatalog } from '@/data/catalog';
import { useSaves, useTouchSave } from '@/data/saves';
import { pokemonInStorage, useOwnedPokemon, useStorages } from '@/data/storage';
import { useTransferSession } from '@/data/transfer-session';
import { setBoxFilter } from '@/data/box-filter';
import { type BoxFilter, EMPTY_FILTER } from '@/domain/box-search';
import { saveScope } from '@/domain/box-workspace';
import { findGroupByGame } from '@/domain/catalog';
import { useDexMode, useDexModeTabs } from '@/features/dex/dex-mode';
import { DexRecordToggle, useDexRecord } from '@/features/dex/dex-record';
import { type DexSource, DexView } from '@/features/dex/dex-view';
import { SaveHeader } from '@/features/games/save-header';
import { SaveModal } from '@/features/saves/save-modal';
import { storageHref } from '@/features/boxes/storage-nav';
import { colors, fonts, spacing, useLayout } from '@/theme';

const MEGA_DEX_GROUP = 'legends-za';

type DexSelection = number | 'mega';

export default function SaveScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const catalog = useCatalog();
  const saves = useSaves();
  const [selection, setSelection] = useState<DexSelection | null>(null);
  const [editing, setEditing] = useState(false);
  const storages = useStorages();
  const owned = useOwnedPokemon();
  const session = useTransferSession({ watch: true });
  const [warning, setWarning] = useState(false);
  useTouchSave(id);
  const [mode, setMode] = useDexMode();
  const modeTabs = useDexModeTabs('dex');
  const [record, setRecord] = useDexRecord('registered');
  const { desktop } = useLayout();

  const save = saves.data?.find((candidate) => candidate.id === id);
  const group = save && catalog.data ? findGroupByGame(catalog.data, save.gameId) : undefined;

  if (!save || !group) {
    const loading = saves.isLoading || catalog.isLoading;
    return (
      <Screen backTo="/games">
        {saves.isError || catalog.isError ? (
          <LoadError />
        ) : loading ? (
          <LoadingState />
        ) : (
          <EmptyState
            message={t('saveForm.missing')}
            action={{
              label: t('saveForm.backToGames'),
              onPress: () => router.replace('/games'),
              testID: 'save-missing-back',
            }}
          />
        )}
      </Screen>
    );
  }

  const game = group.games.find((candidate) => candidate.id === save.gameId);
  const saveStorage = storages.data?.find((storage) => storage.save?.id === save.id);
  const boxed = saveStorage && owned.data ? pokemonInStorage(saveStorage, owned.data) : [];
  const connected = session.data?.saveId === save.id;
  const connection = saveStorage?.connection ?? 'home';
  const storageName = t(connection === 'bank' ? 'boxes.bank' : 'boxes.home');
  const dexes = group.pokedexes;
  const hasMegaDex = group.slug === MEGA_DEX_GROUP;
  const current = selection === 'mega' && !hasMegaDex ? dexes[0].id : (selection ?? dexes[0].id);
  const source: DexSource = current === 'mega' ? { kind: 'mega' } : { kind: 'dex', pokedexIds: [current] };

  const openBoxes = () =>
    connected ? setWarning(true) : router.navigate({ pathname: '/games/boxes', params: { id: save.id } });
  const searchBoxes = (patch: Partial<BoxFilter>) => {
    if (saveStorage)
      setBoxFilter(saveScope(saveStorage.id), { ...EMPTY_FILTER, ...patch }, { showResults: true });
    openBoxes();
  };
  const tabs = [
    ...dexes.map((dex) => ({
      value: dex.id as DexSelection,
      label: dex.name,
      testID: `dex-tab-${dex.slug}`,
    })),
    ...(hasMegaDex
      ? [{ value: 'mega' as DexSelection, label: t('dex.mega.chip'), testID: 'dex-tab-mega' }]
      : []),
  ];
  const recordToggle =
    current === 'mega' ? null : <DexRecordToggle value={record} onChange={setRecord} testPrefix="dex" />;
  const header = (
    <View style={styles.header}>
      <Breadcrumb
        trail={[{ label: t('tabs.games'), href: '/games' }]}
        current={save.name}
        testID="save-breadcrumb"
      />
      <SaveHeader
        save={save}
        group={group}
        game={game}
        connectedTo={connected ? storageName : null}
        onOpenBoxes={openBoxes}
        onEdit={() => setEditing(true)}
      />
      <Tabs
        items={tabs}
        value={current}
        onChange={setSelection}
        leading={<Text style={styles.dexLabel}>{t('dex.selectorLabel')}</Text>}
        trailing={
          desktop ? (
            <View style={styles.trailing}>
              <TabList items={modeTabs} value={mode} onChange={setMode} />
              {recordToggle}
            </View>
          ) : null
        }
      />
      {desktop ? null : <Tabs items={modeTabs} value={mode} onChange={setMode} />}
      {desktop ? null : recordToggle}
    </View>
  );

  return (
    <Screen documentTitle={save.name} flush>
      <DexView
        key={current}
        saveId={save.id}
        source={source}
        record={current === 'mega' ? 'registered' : record}
        header={header}
        onSearchBoxes={searchBoxes}
      />
      <SaveModal
        game={editing && game ? game : null}
        save={save}
        boxed={boxed}
        connected={connected}
        onClose={() => setEditing(false)}
        onDeleted={() => router.dismissTo('/games')}
      />
      <ConfirmDialog
        visible={warning}
        title={t('boxes.session.openBoxesTitle')}
        message={t('boxes.session.openBoxesMessage', { save: save.name, storage: storageName })}
        confirmLabel={t(connection === 'bank' ? 'boxes.session.openBank' : 'boxes.session.openHome')}
        onConfirm={() => {
          setWarning(false);
          router.navigate(storageHref(connection));
        }}
        onCancel={() => setWarning(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.lg,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dexLabel: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
