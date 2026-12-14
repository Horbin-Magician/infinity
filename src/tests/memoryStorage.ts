import { SAVE_STORAGE_KEY, type KeyValueStorage } from '@/core/save/SaveManager';

export function memoryStorage(initial?: string): KeyValueStorage {
  const files = new Map<string, string>();
  if (initial) files.set(SAVE_STORAGE_KEY, initial);
  return {
    getItem: key => files.get(key) ?? null,
    setItem: (key, value) => files.set(key, value),
  };
}
