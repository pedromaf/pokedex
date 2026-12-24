import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { useCatalog } from '@/data/catalog';
import { useCreateSave } from '@/data/saves';
import { SaveForm } from '@/features/saves/save-form';

export default function NewSaveScreen() {
  const { t } = useTranslation();
  const { group: groupParam } = useLocalSearchParams<{ group: string }>();
  const catalog = useCatalog();
  const createSave = useCreateSave();
  const group = catalog.data?.find((candidate) => String(candidate.id) === groupParam);

  return (
    <Screen title={t('saveForm.titleNew')} subtitle={group?.name} backTo="/games" size="narrow">
      {group ? (
        <SaveForm
          games={group.games}
          submitLabel={t('saveForm.create')}
          submitting={createSave.isPending}
          error={createSave.error ? t('common.saveError') : null}
          onSubmit={(input) =>
            createSave.mutate(input, {
              onSuccess: (id) => router.replace({ pathname: '/games/save', params: { id } }),
            })
          }
        />
      ) : (
        <EmptyState message={catalog.isLoading ? t('common.loading') : t('common.notFound')} />
      )}
    </Screen>
  );
}
