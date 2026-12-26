import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { useDeleteSave, useSaves, useUpdateSave } from '@/data/saves';
import { pokemonInStorage, useOwnedPokemon, useStorages } from '@/data/storage';
import { findGroupByGame } from '@/domain/catalog';
import { SaveForm } from '@/features/saves/save-form';

export default function EditSaveScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const catalog = useCatalog();
  const saves = useSaves();
  const updateSave = useUpdateSave();
  const deleteSave = useDeleteSave();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const storages = useStorages();
  const owned = useOwnedPokemon();
  const save = saves.data?.find((candidate) => candidate.id === id);
  const group = save && catalog.data ? findGroupByGame(catalog.data, save.gameId) : undefined;
  const saveStorage = storages.data?.find((storage) => storage.save?.id === id);
  const boxedCount = saveStorage && owned.data ? pokemonInStorage(saveStorage, owned.data).length : 0;
  const gameName = group?.games.find((game) => game.id === save?.gameId)?.name ?? group?.name;

  return (
    <Screen title={t('saveForm.titleEdit')} subtitle={gameName} backTo="/games" size="narrow">
      {save && group ? (
        <SaveForm
          games={group.games.filter((game) => game.supportsSaves || game.id === save.gameId)}
          initial={save}
          submitLabel={t('saveForm.update')}
          submitting={updateSave.isPending}
          error={updateSave.error || deleteSave.error ? t('common.saveError') : null}
          onSubmit={(input) =>
            updateSave.mutate({ id: save.id, ...input }, { onSuccess: () => router.back() })
          }
          footer={
            confirmingDelete ? (
              <Button
                label={
                  boxedCount > 0
                    ? t('saveForm.confirmDeleteWithPokemon', { count: boxedCount })
                    : t('saveForm.confirmDelete')
                }
                disabled={deleteSave.isPending}
                onPress={() => deleteSave.mutate(save.id, { onSuccess: () => router.dismissTo('/games') })}
                testID="save-confirm-delete"
              />
            ) : (
              <Button
                label={t('saveForm.delete')}
                variant="secondary"
                onPress={() => setConfirmingDelete(true)}
                testID="save-delete"
              />
            )
          }
        />
      ) : saves.isError || catalog.isError ? (
        <LoadError />
      ) : saves.isLoading || catalog.isLoading ? (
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
