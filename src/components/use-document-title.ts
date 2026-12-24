import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

export function useDocumentTitle(title: string | undefined) {
  const { t } = useTranslation();
  const appName = t('app.name');
  const text = title ? `${title} · ${appName}` : appName;

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web') document.title = text;
    }, [text]),
  );
}
