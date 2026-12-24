import type { MemoryRecord, PlayerProfile } from '../types';

const DB_NAME = 'love-exe-platform';
const DB_VERSION = 1;
const PROFILE_STORE = 'profiles';
const MEMORY_STORE = 'memories';
const META_STORE = 'meta';

type StoreName = typeof PROFILE_STORE | typeof MEMORY_STORE | typeof META_STORE;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROFILE_STORE)) db.createObjectStore(PROFILE_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(MEMORY_STORE)) db.createObjectStore(MEMORY_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local database.'));
  });
}

async function requestValue<T>(storeName: StoreName, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = action(tx.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Local database request failed.'));
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error ?? new Error('Local database transaction failed.'));
  });
}

export const storage = {
  listProfiles: () => requestValue<PlayerProfile[]>(PROFILE_STORE, 'readonly', (store) => store.getAll()),
  saveProfile: (profile: PlayerProfile) => requestValue<IDBValidKey>(PROFILE_STORE, 'readwrite', (store) => store.put(profile)),
  listMemories: () => requestValue<MemoryRecord[]>(MEMORY_STORE, 'readonly', (store) => store.getAll()),
  saveMemory: (memory: MemoryRecord) => requestValue<IDBValidKey>(MEMORY_STORE, 'readwrite', (store) => store.put(memory)),
  deleteMemory: (id: string) => requestValue<undefined>(MEMORY_STORE, 'readwrite', (store) => store.delete(id)),
  getActiveProfile: async () => {
    const result = await requestValue<{ key: string; value: string } | undefined>(META_STORE, 'readonly', (store) => store.get('active-profile'));
    return result?.value ?? null;
  },
  setActiveProfile: (id: string) => requestValue<IDBValidKey>(META_STORE, 'readwrite', (store) => store.put({ key: 'active-profile', value: id }))
};