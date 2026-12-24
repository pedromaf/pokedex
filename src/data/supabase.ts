import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';

import { readSupabaseEnv } from './supabase-env';

const { url, publishableKey } = readSupabaseEnv();

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
