import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { LoadingState } from '@/components/loading-state';
import { LoadError } from '@/components/load-error';
import { Screen } from '@/components/screen';
import { useTouchSave } from '@/data/saves';
import { useStorages } from '@/data/storage';
import { type TransferSession, transferSessionKey, useTransferSession } from '@/data/transfer-session';
import { saveScope } from '@/domain/box-workspace';
import { StorageScreen } from '@/features/boxes/storage-screen';

export default function SaveBoxesScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const storages = useStorages();
  const session = useTransferSession({ watch: true });
  const storage = storages.data?.find((candidate) => candidate.save?.id === id);
  const queryClient = useQueryClient();
  const sessionReady = session.data !== undefined || session.isError;
  useTouchSave(id);

  useFocusEffect(
    useCallback(() => {
      const current = queryClient.getQueryData<TransferSession | null>(transferSessionKey);
      if (sessionReady && current?.saveId === id) router.replace({ pathname: '/games/save', params: { id } });
    }, [id, queryClient, sessionReady]),
  );

  if (storage && sessionReady) return <StorageScreen key={storage.id} scope={saveScope(storage.id)} />;

  return (
    <Screen backTo="/games">
      {storages.isError ? (
        <LoadError />
      ) : storages.isLoading || !sessionReady ? (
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
