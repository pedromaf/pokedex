import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import { Platform } from 'react-native';

import { getPreferences, type LanguagePreference } from '@/data/preferences';

import en from './locales/en.json';
import ptBR from './locales/pt-BR.json';

export const supportedLanguages = ['pt-BR', 'en'] as const;
export type SupportedLanguage = (typeof supportedLanguages)[number];

const fallbackLanguage: SupportedLanguage = 'pt-BR';

function detectLanguage(): SupportedLanguage {
  try {
    const [locale] = getLocales();
    if (locale?.languageCode === 'en') return 'en';
  } catch {
    return fallbackLanguage;
  }
  return fallbackLanguage;
}

export function resolveLanguage(preference: LanguagePreference): SupportedLanguage {
  return preference === 'system' ? detectLanguage() : preference;
}

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: {
    'pt-BR': { translation: ptBR },
    en: { translation: en },
  },
  lng: resolveLanguage(getPreferences().language),
  fallbackLng: fallbackLanguage,
  interpolation: { escapeValue: false },
  returnNull: false,
});

function syncDocumentLanguage(language: string) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = language;
}

syncDocumentLanguage(i18n.language);
i18n.on('languageChanged', syncDocumentLanguage);

export default i18n;
