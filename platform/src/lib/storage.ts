import type { AchievementRecord, MediaAsset, MemoryRecord, PersonalEvent, PlayerProfile, QuestionAnswer, VirtualFile, WorldProgress } from '../types';
import type { BackupData } from './backup';

const DB_NAME = 'love-exe-platform';
const DB_VERSION = 6;
const PROFILE_STORE = 'profiles';
const MEMORY_STORE = 'memories';
const META_STORE = 'meta';
const ANSWER_STORE = 'answers';
const ASSET_STORE = 'assets';
const FILE_STORE = 'virtual-files';
const ACHIEVEMENT_STORE = 'achievements';
const EVENT_STORE = 'events';

type StoreName = typeof PROFILE_STORE | typeof MEMORY_STORE | typeof META_STORE | typeof ANSWER_STORE | typeof ASSET_STORE | typeof FILE_STORE | typeof ACHIEVEMENT_STORE | typeof EVENT_STORE;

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
      if (!db.objectStoreNames.contains(ANSWER_STORE)) db.createObjectStore(ANSWER_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(ASSET_STORE)) db.createObjectStore(ASSET_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(FILE_STORE)) db.createObjectStore(FILE_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(ACHIEVEMENT_STORE)) db.createObjectStore(ACHIEVEMENT_STORE, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(EVENT_STORE)) db.createObjectStore(EVENT_STORE, { keyPath: 'id' });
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
  listAnswers: () => requestValue<QuestionAnswer[]>(ANSWER_STORE, 'readonly', (store) => store.getAll()),
  listAssets: () => requestValue<MediaAsset[]>(ASSET_STORE, 'readonly', (store) => store.getAll()),
  saveAsset: (asset: MediaAsset) => requestValue<IDBValidKey>(ASSET_STORE, 'readwrite', (store) => store.put(asset)),
  deleteAsset: (id: string) => requestValue<undefined>(ASSET_STORE, 'readwrite', (store) => store.delete(id)),
  listVirtualFiles: () => requestValue<VirtualFile[]>(FILE_STORE, 'readonly', (store) => store.getAll()),
  saveVirtualFile: (file: VirtualFile) => requestValue<IDBValidKey>(FILE_STORE, 'readwrite', (store) => store.put(file)),
  deleteVirtualFile: (id: string) => requestValue<undefined>(FILE_STORE, 'readwrite', (store) => store.delete(id)),
  listAchievements: () => requestValue<AchievementRecord[]>(ACHIEVEMENT_STORE, 'readonly', (store) => store.getAll()),
  saveAchievement: (record: AchievementRecord) => requestValue<IDBValidKey>(ACHIEVEMENT_STORE, 'readwrite', (store) => store.put(record)),
  listEvents: () => requestValue<PersonalEvent[]>(EVENT_STORE, 'readonly', (store) => store.getAll()),
  saveEvent: (event: PersonalEvent) => requestValue<IDBValidKey>(EVENT_STORE, 'readwrite', (store) => store.put(event)),
  deleteEvent: (id: string) => requestValue<undefined>(EVENT_STORE, 'readwrite', (store) => store.delete(id)),
  importBackup: async (data: BackupData): Promise<void> => {
    const db = await openDatabase();
    return new Promise<void>((resolve, reject) => {
      const stores = [PROFILE_STORE, MEMORY_STORE, ANSWER_STORE, ASSET_STORE, FILE_STORE, ACHIEVEMENT_STORE, EVENT_STORE, META_STORE];
      const tx = db.transaction(stores, 'readwrite');
      for (const item of data.profiles) tx.objectStore(PROFILE_STORE).put(item);
      for (const item of data.memories) tx.objectStore(MEMORY_STORE).put(item);
      for (const item of data.answers) tx.objectStore(ANSWER_STORE).put(item);
      const assetStore = tx.objectStore(ASSET_STORE);
      for (const item of data.assets) {
        const existingRequest = assetStore.get(item.id);
        existingRequest.onsuccess = () => {
          const existing = existingRequest.result as MediaAsset | undefined;
          const keepCloudLink = existing?.profileId === item.profileId && Boolean(existing.ownerId && existing.objectPath && existing.bucketId);
          assetStore.put(keepCloudLink ? {
            ...item,
            ownerId: existing!.ownerId,
            coupleId: existing!.coupleId,
            bucketId: existing!.bucketId,
            objectPath: existing!.objectPath,
            visibility: existing!.visibility
          } : item);
        };
      }
      for (const item of data.virtualFiles) tx.objectStore(FILE_STORE).put(item);
      for (const item of data.achievements) tx.objectStore(ACHIEVEMENT_STORE).put(item);
      for (const item of data.events) tx.objectStore(EVENT_STORE).put(item);
      for (const item of data.worldProgress) {
        const zoneId = item.zoneId ?? item.progress.zoneId ?? 'signal-garden';
        const progress = { ...item.progress, zoneId };
        tx.objectStore(META_STORE).put({ key: 'world:' + item.profileId + ':' + zoneId, value: progress });
        if (zoneId === 'signal-garden') tx.objectStore(META_STORE).put({ key: 'world:' + item.profileId, value: progress });
      }
      if (data.activeProfileId) tx.objectStore(META_STORE).put({ key: 'active-profile', value: data.activeProfileId });
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { const error = tx.error ?? new Error('Backup import failed.'); db.close(); reject(error); };
      tx.onabort = () => { const error = tx.error ?? new Error('Backup import was cancelled.'); db.close(); reject(error); };
    });
  },
  getWorldProgress: async (profileId: string, zoneId: 'signal-garden' | 'neon-ruins' | 'aurora-archive' = 'signal-garden') => {
    const result = await requestValue<{ key: string; value: WorldProgress } | undefined>(META_STORE, 'readonly', (store) => store.get('world:' + profileId + ':' + zoneId));
    if (result?.value) return { ...result.value, zoneId };
    if (zoneId === 'signal-garden') {
      const legacy = await requestValue<{ key: string; value: WorldProgress } | undefined>(META_STORE, 'readonly', (store) => store.get('world:' + profileId));
      return legacy?.value ? { ...legacy.value, zoneId: 'signal-garden' as const } : null;
    }
    return null;
  },
  listWorldProgress: async (profileId: string) => {
    const zones = ['signal-garden', 'neon-ruins', 'aurora-archive'] as const;
    const entries = await Promise.all(zones.map(async (zoneId) => {
      const progress = await storage.getWorldProgress(profileId, zoneId);
      return progress ? { profileId, zoneId, progress } : null;
    }));
    return entries.filter((entry): entry is { profileId: string; zoneId: typeof zones[number]; progress: WorldProgress } => entry !== null);
  },
  saveWorldProgress: (profileId: string, value: WorldProgress, zoneId: 'signal-garden' | 'neon-ruins' | 'aurora-archive' = value.zoneId ?? 'signal-garden') => requestValue<IDBValidKey>(META_STORE, 'readwrite', (store) => {
    const progress = { ...value, zoneId };
    const request = store.put({ key: 'world:' + profileId + ':' + zoneId, value: progress });
    if (zoneId === 'signal-garden') store.put({ key: 'world:' + profileId, value: progress });
    return request;
  }),
  saveAnswer: (answer: QuestionAnswer) => requestValue<IDBValidKey>(ANSWER_STORE, 'readwrite', (store) => store.put(answer)),
  getActiveProfile: async () => {
    const result = await requestValue<{ key: string; value: string } | undefined>(META_STORE, 'readonly', (store) => store.get('active-profile'));
    return result?.value ?? null;
  },
  setActiveProfile: (id: string) => requestValue<IDBValidKey>(META_STORE, 'readwrite', (store) => store.put({ key: 'active-profile', value: id }))
};