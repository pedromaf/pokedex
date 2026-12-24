import { createClient } from '@supabase/supabase-js';

import { type Database } from './database.types';
import { readSupabaseEnv } from './supabase-env';

const { url, publishableKey } = readSupabaseEnv();

const isBrowser = typeof window !== 'undefined';

export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    storage: isBrowser ? window.localStorage : undefined,
    autoRefreshToken: isBrowser,
    persistSession: isBrowser,
    detectSessionInUrl: isBrowser,
  },
});
