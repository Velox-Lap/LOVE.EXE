import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { storage } from './storage';
import type { AchievementRecord, MediaAsset, MemoryRecord, PersonalEvent, PlayerProfile, QuestionAnswer, VirtualFile, WorldProgress } from '../types';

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

  it('imports a complete local backup in one IndexedDB transaction', async () => {
    const profile: PlayerProfile = { id: 'restore-p1', displayName: 'Restored', avatar: '✦', createdAt: '2026-12-25T00:00:00.000Z' };
    const memory: MemoryRecord = { id: 'restore-m1', profileId: profile.id, title: 'Restored memory', body: 'Backup content', category: 'Journal', visibility: 'private', createdAt: '2026-12-25T00:00:00.000Z' };
    const answer: QuestionAnswer = { id: profile.id + ':q1', profileId: profile.id, questionId: 'q1', answer: 'Ocean', visibility: 'shared', updatedAt: '2026-12-25T00:00:00.000Z' };
    const asset: MediaAsset = { id: 'restore-a1', profileId: profile.id, name: 'note.wav', mimeType: 'audio/wav', size: 4, createdAt: '2026-12-25T00:00:00.000Z', blob: new Blob(['tone'], { type: 'audio/wav' }) };
    await storage.saveAsset({ ...asset, ownerId: 'owner-1', visibility: 'private', bucketId: 'love-media', objectPath: 'owner-1/' + profile.id + '/restore-a1.wav' });
    const file: VirtualFile = { id: 'restore-f1', profileId: profile.id, name: 'hello.txt', content: 'hello world', updatedAt: '2026-12-25T00:00:00.000Z' };
    const achievement: AchievementRecord = { id: profile.id + ':first-memory', profileId: profile.id, achievementId: 'first-memory', unlockedAt: '2026-12-25T00:00:00.000Z' };
    const progress: WorldProgress = { x: 4, y: 3, collected: ['memory-shard'], questComplete: false };
    await storage.importBackup({
      profiles: [profile], memories: [memory], answers: [answer], assets: [asset], virtualFiles: [file],
      achievements: [achievement], events: [{ id: 'restore-e1', profileId: profile.id, title: 'Anniversary', kind: 'anniversary', date: '2027-07-31', recurrence: 'yearly', reminderEnabled: true, createdAt: '2026-12-25T00:00:00.000Z', updatedAt: '2026-12-25T00:00:00.000Z' }], worldProgress: [{ profileId: profile.id, progress }], activeProfileId: profile.id
    });
    expect(await storage.listProfiles()).toEqual([profile]);
    expect(await storage.listMemories()).toEqual([memory]);
    expect(await storage.listAnswers()).toEqual([answer]);
    const restoredAssets = await storage.listAssets();
    expect(restoredAssets[0].name).toBe('note.wav');
    expect(restoredAssets[0].blob).toBeInstanceOf(Blob);
    expect(restoredAssets[0].objectPath).toBe('owner-1/' + profile.id + '/restore-a1.wav');
    expect(restoredAssets[0].ownerId).toBe('owner-1');
    expect(await storage.listVirtualFiles()).toEqual([file]);
    expect(await storage.listAchievements()).toEqual([achievement]);
    expect((await storage.listEvents()).map((item) => item.title)).toEqual(['Anniversary']);
    expect(await storage.getWorldProgress(profile.id)).toEqual({ ...progress, zoneId: 'signal-garden' });
    expect(await storage.getActiveProfile()).toBe(profile.id);
  });

  it('persists private event reminders per player', async () => {
    const record: PersonalEvent = { id: 'p1:event-1', profileId: 'p1', title: 'Birthday', kind: 'birthday', date: '2010-05-27', recurrence: 'yearly', reminderEnabled: true, createdAt: '2026-12-25T00:00:00.000Z', updatedAt: '2026-12-25T00:00:00.000Z' };
    await storage.saveEvent(record);
    expect(await storage.listEvents()).toEqual([record]);
    await storage.deleteEvent(record.id);
    expect(await storage.listEvents()).toEqual([]);
  });

  it('keeps earned achievements after activity records change', async () => {
    const record: AchievementRecord = { id: 'p1:first-memory', profileId: 'p1', achievementId: 'first-memory', unlockedAt: new Date().toISOString() };
    await storage.saveAchievement(record);
    expect(await storage.listAchievements()).toEqual([record]);
  });

  it('keeps independent local saves for every campaign zone', async () => {
    const garden: WorldProgress = { zoneId: 'signal-garden', x: 6, y: 3, collected: ['memory-shard'], questComplete: true, inventory: ['memory-seed'], dialogueChoices: { nova: 'garden-hint' } };
    const ruins: WorldProgress = { zoneId: 'neon-ruins', x: 9, y: 2, collected: ['rust-key'], questComplete: false, inventory: [], dialogueChoices: { echo: 'ruins-route' } };
    await storage.saveWorldProgress('p1', garden);
    await storage.saveWorldProgress('p1', ruins);
    expect(await storage.getWorldProgress('p1', 'signal-garden')).toEqual(garden);
    expect(await storage.getWorldProgress('p1', 'neon-ruins')).toEqual(ruins);
    expect(await storage.getWorldProgress('p1', 'aurora-archive')).toBeNull();
    expect(await storage.listWorldProgress('p1')).toHaveLength(2);
    expect(await storage.getWorldProgress('p2', 'neon-ruins')).toBeNull();
  });

  it('persists world progress per player', async () => {
    const progress: WorldProgress = { x: 7, y: 4, collected: ['memory-shard'], questComplete: false };
    await storage.saveWorldProgress('p1', progress);
    expect(await storage.getWorldProgress('p1')).toEqual({ ...progress, zoneId: 'signal-garden' });
    expect(await storage.getWorldProgress('p2')).toBeNull();
  });
});
