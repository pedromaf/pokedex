import '../local-storage';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { backend } from '../backend';
import { type Database, type Json } from '../database.types';
import { serverUrl } from '../server-url';
import { readSupabaseEnv } from '../supabase-env';

const AUTH_STORAGE_KEY = 'pokedex-sync-auth';
const LAST_SYNC_KEY = 'pokedex.lastSync';

let cached: { url: string; client: SupabaseClient<Database> } | null = null;

export function syncClient(): SupabaseClient<Database> {
  const url = serverUrl();
  if (cached?.url !== url) {
    cached = {
      url,
      client: createClient<Database>(url, readSupabaseEnv().publishableKey, {
        auth: {
          storage: localStorage,
          storageKey: AUTH_STORAGE_KEY,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      }),
    };
  }
  return cached.client;
}

export type SyncSides = { device: unknown; server: unknown };

export async function readSyncSides(): Promise<SyncSides> {
  const [device, server] = await Promise.all([
    backend.backup.exportBackup(),
    syncClient().rpc('export_backup'),
  ]);
  if (server.error) throw server.error;
  return { device, server: server.data };
}

function markSynced(): void {
  localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString());
}

export function lastSyncAt(): string | null {
  return localStorage.getItem(LAST_SYNC_KEY);
}

export async function uploadToServer(device: unknown): Promise<void> {
  const { error } = await syncClient().rpc('import_backup', { backup: device as Json });
  if (error) throw error;
  markSynced();
}

export async function downloadFromServer(server: unknown): Promise<void> {
  await backend.backup.importBackup(server);
  markSynced();
}
