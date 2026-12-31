import './local-storage';

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { type Database } from './database.types';
import { serverUrl } from './server-url';
import { readSupabaseEnv } from './supabase-env';

const { publishableKey } = readSupabaseEnv();

export const supabase = createClient<Database>(serverUrl(), publishableKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    void supabase.auth.startAutoRefresh();
  } else {
    void supabase.auth.stopAutoRefresh();
  }
});
