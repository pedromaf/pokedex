import { createClient } from '@supabase/supabase-js';

import { readSupabaseEnv } from './supabase-env';

const { url, publishableKey } = readSupabaseEnv();

const isBrowser = typeof window !== 'undefined';

export const supabase = createClient(url, publishableKey, {
  auth: {
    storage: isBrowser ? window.localStorage : undefined,
    autoRefreshToken: isBrowser,
    persistSession: isBrowser,
    detectSessionInUrl: isBrowser,
  },
});
