import './local-storage';

import { createClient } from '@supabase/supabase-js';

import { type Database } from './database.types';
import { readSupabaseEnv } from './supabase-env';

const { url, publishableKey } = readSupabaseEnv();

export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
