import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { ShinyIcon } from '@/components/shiny-icon';
import { type TabItem } from '@/components/tabs';
import { type DexMode } from '@/domain/dex';

export function useDexMode(): [DexMode, (mode: DexMode) => void] {
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: DexMode = params.mode === 'shiny' ? 'shiny' : 'normal';
  const setMode = useCallback((next: DexMode) => router.setParams({ mode: next }), []);
  return [mode, setMode];
}

export function useDexModeTabs(testPrefix: string): TabItem<DexMode>[] {
  const { t } = useTranslation();
  return useMemo(
    () => [
      { value: 'normal', label: t('livingDex.modes.normal'), testID: `${testPrefix}-mode-normal` },
      {
        value: 'shiny',
        label: t('livingDex.modes.shiny'),
        icon: <ShinyIcon />,
        testID: `${testPrefix}-mode-shiny`,
      },
    ],
    [t, testPrefix],
  );
}
