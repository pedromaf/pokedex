import { type Connection as StorageKind } from '@/domain/transfer';

export const STORAGE_KINDS: readonly StorageKind[] = ['home', 'bank'];

export function storageHref(kind: StorageKind) {
  return kind === 'home' ? ('/storage/home' as const) : ('/storage/bank' as const);
}
