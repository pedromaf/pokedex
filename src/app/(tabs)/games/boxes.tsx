import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { useStorages } from '@/data/storage';
import { saveScope } from '@/domain/box-workspace';
import { StorageScreen } from '@/features/boxes/storage-screen';

export default function SaveBoxesScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const storages = useStorages();
  const storage = storages.data?.find((candidate) => candidate.save?.id === id);

  if (storage) return <StorageScreen key={storage.id} scope={saveScope(storage.id)} />;

  return (
    <Screen backTo="/games">
      {storages.isError ? (
        <LoadError />
      ) : storages.isLoading ? (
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
