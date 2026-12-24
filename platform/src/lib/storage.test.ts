import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { storage } from './storage';
import type { AchievementRecord, MediaAsset, MemoryRecord, PlayerProfile, QuestionAnswer, VirtualFile, WorldProgress } from '../types';

Reflect.set(globalThis, 'window', globalThis);

async function resetDatabase() {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase('love-exe-platform');
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Database reset was blocked.'));
  });
}

describe('IndexedDB persistence', () => {
  beforeEach(async () => resetDatabase());

  it('persists profiles and active profile selection', async () => {
    const profile: PlayerProfile = { id: 'p1', displayName: 'Player One', avatar: '✦', createdAt: new Date().toISOString() };
    await storage.saveProfile(profile);
    await storage.setActiveProfile(profile.id);
    expect(await storage.listProfiles()).toEqual([profile]);
    expect(await storage.getActiveProfile()).toBe('p1');
  });

  it('persists written memories and question answers', async () => {
    const memory: MemoryRecord = { id: 'm1', profileId: 'p1', title: 'First', body: 'A saved moment', category: 'Journal', visibility: 'private', createdAt: new Date().toISOString() };
    const answer: QuestionAnswer = { id: 'p1:q1', profileId: 'p1', questionId: 'q1', answer: 'Ocean', visibility: 'shared', updatedAt: new Date().toISOString() };
    await storage.saveMemory(memory);
    await storage.saveAnswer(answer);
    expect(await storage.listMemories()).toEqual([memory]);
    expect(await storage.listAnswers()).toEqual([answer]);
    await storage.deleteMemory('m1');
    expect(await storage.listMemories()).toEqual([]);
  });

  it('persists binary media and virtual text files', async () => {
    const asset: MediaAsset = { id: 'a1', profileId: 'p1', name: 'photo.png', mimeType: 'image/png', size: 4, createdAt: new Date().toISOString(), blob: new Blob(['test'], { type: 'image/png' }) };
    const file: VirtualFile = { id: 'f1', profileId: 'p1', name: 'note.txt', content: 'hello', updatedAt: new Date().toISOString() };
    await storage.saveAsset(asset);
    await storage.saveVirtualFile(file);
    const [assets, files] = await Promise.all([storage.listAssets(), storage.listVirtualFiles()]);
    expect(assets[0].name).toBe('photo.png');
    expect(await assets[0].blob.text()).toBe('test');
    expect(files).toEqual([file]);
    await storage.deleteAsset('a1');
    await storage.deleteVirtualFile('f1');
    expect(await storage.listAssets()).toEqual([]);
    expect(await storage.listVirtualFiles()).toEqual([]);
  });

  it('keeps earned achievements after activity records change', async () => {
    const record: AchievementRecord = { id: 'p1:first-memory', profileId: 'p1', achievementId: 'first-memory', unlockedAt: new Date().toISOString() };
    await storage.saveAchievement(record);
    expect(await storage.listAchievements()).toEqual([record]);
  });

  it('persists world progress per player', async () => {
    const progress: WorldProgress = { x: 7, y: 4, collected: ['memory-shard'], questComplete: false };
    await storage.saveWorldProgress('p1', progress);
    expect(await storage.getWorldProgress('p1')).toEqual(progress);
    expect(await storage.getWorldProgress('p2')).toBeNull();
  });
});
