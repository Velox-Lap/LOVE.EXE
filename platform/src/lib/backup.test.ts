import { describe, expect, it } from 'vitest';
import { buildBackup, buildEncryptedBackup, parseBackup } from './backup';
import type { BackupData } from './backup';

const sample: BackupData = {
  profiles: [{ id: 'p1', displayName: 'One', avatar: '✦', createdAt: '2026-12-25T00:00:00.000Z' }],
  memories: [{ id: 'm1', profileId: 'p1', title: 'Memory', body: 'A moment', category: 'Journal', visibility: 'private', createdAt: '2026-12-25T00:00:00.000Z' }],
  answers: [{ id: 'p1:q1', profileId: 'p1', questionId: 'q1', answer: 'Ocean', visibility: 'shared', updatedAt: '2026-12-25T00:00:00.000Z' }],
  assets: [{ id: 'a1', profileId: 'p1', name: 'photo.png', mimeType: 'image/png', size: 4, createdAt: '2026-12-25T00:00:00.000Z', blob: new Blob(['test'], { type: 'image/png' }) }],
  virtualFiles: [{ id: 'f1', profileId: 'p1', name: 'note.txt', content: 'hello', updatedAt: '2026-12-25T00:00:00.000Z' }],
  achievements: [{ id: 'p1:first-memory', profileId: 'p1', achievementId: 'first-memory', unlockedAt: '2026-12-25T00:00:00.000Z' }],
  events: [{ id: 'e1', profileId: 'p1', title: 'Anniversary', kind: 'anniversary', date: '2027-07-31', recurrence: 'yearly', reminderEnabled: true, createdAt: '2026-12-25T00:00:00.000Z', updatedAt: '2026-12-25T00:00:00.000Z' }],
  worldProgress: [
    { profileId: 'p1', zoneId: 'signal-garden', progress: { zoneId: 'signal-garden', x: 3, y: 2, collected: ['memory-shard'], questComplete: false, checkpoint: { x: 2, y: 5 }, inventory: [], dialogueChoices: { nova: 'garden-hint' } } },
    { profileId: 'p1', zoneId: 'neon-ruins', progress: { zoneId: 'neon-ruins', x: 9, y: 2, collected: ['rust-key'], questComplete: false, inventory: ['memory-seed'], dialogueChoices: { echo: 'ruins-route' } } },
    { profileId: 'p1', zoneId: 'aurora-archive', progress: { zoneId: 'aurora-archive', x: 1, y: 1, collected: [], questComplete: false, inventory: ['memory-seed', 'neon-emblem'], dialogueChoices: {} } }
  ],
  activeProfileId: 'p1'
};

describe('LOVE.EXE local backup format', () => {
  it('round-trips local records and binary media', async () => {
    const json = await buildBackup(sample);
    const restored = await parseBackup(json);
    expect(restored.profiles).toEqual(sample.profiles);
    expect(restored.memories).toEqual(sample.memories);
    expect(restored.answers).toEqual(sample.answers);
    expect(restored.virtualFiles).toEqual(sample.virtualFiles);
    expect(restored.achievements).toEqual(sample.achievements);
    expect(restored.events).toEqual(sample.events);
    expect(restored.worldProgress).toEqual(sample.worldProgress);
    expect(restored.activeProfileId).toBe('p1');
    expect(await restored.assets[0].blob.text()).toBe('test');
    expect(restored.assets[0].mimeType).toBe('image/png');
  });

  it('encrypts backup contents and restores them with the correct passphrase', async () => {
    const passphrase = 'A-long-private-backup-key-2026';
    const encrypted = await buildEncryptedBackup(sample, passphrase);
    expect(encrypted).not.toContain('Ocean');
    expect(encrypted).not.toContain('A moment');
    const envelope = JSON.parse(encrypted) as { version: number; encryption: { cipher: string; kdf: string } };
    expect(envelope.version).toBe(2);
    expect(envelope.encryption.cipher).toBe('AES-256-GCM');
    expect(envelope.encryption.kdf).toBe('PBKDF2-SHA-256');
    const restored = await parseBackup(encrypted, passphrase);
    expect(restored.profiles).toEqual(sample.profiles);
    expect(restored.memories).toEqual(sample.memories);
    expect(restored.events).toEqual(sample.events);
    expect(await restored.assets[0].blob.text()).toBe('test');
  });

  it('imports legacy backups that predate the events collection', async () => {
    const json = await buildBackup(sample);
    const legacy = JSON.parse(json) as { data: Record<string, unknown> };
    delete legacy.data.events;
    const restored = await parseBackup(JSON.stringify(legacy));
    expect(restored.events).toEqual([]);
  });

  it('rejects malformed calendar dates in event records', async () => {
    const json = await buildBackup(sample);
    const altered = JSON.parse(json) as { data: { events: Array<{ date: string }> } };
    altered.data.events[0].date = '2027-02-29';
    await expect(parseBackup(JSON.stringify(altered))).rejects.toThrow(/invalid event record/);
  });


  it('rejects world checkpoints outside the playable map', async () => {
    const json = await buildBackup(sample);
    const altered = JSON.parse(json) as { data: { worldProgress: Array<{ progress: { checkpoint?: { x: number; y: number } } }> } };
    altered.data.worldProgress[0].progress.checkpoint = { x: 99, y: 99 };
    await expect(parseBackup(JSON.stringify(altered))).rejects.toThrow(/invalid world checkpoint/);
  });


  it('rejects collectibles assigned to the wrong campaign zone', async () => {
    const json = await buildBackup(sample);
    const altered = JSON.parse(json) as { data: { worldProgress: Array<{ zoneId: string; progress: { collected: string[] } }> } };
    altered.data.worldProgress[0].progress.collected.push('rust-key');
    await expect(parseBackup(JSON.stringify(altered))).rejects.toThrow(/invalid world progress/);
  });

  it('rejects an incorrect encrypted-backup passphrase', async () => {
    const encrypted = await buildEncryptedBackup(sample, 'A-long-private-backup-key-2026');
    await expect(parseBackup(encrypted, 'A-different-backup-key-2026')).rejects.toThrow(/could not be decrypted/);
  });

  it('requires a sufficiently long passphrase for encrypted backups', async () => {
    await expect(buildEncryptedBackup(sample, 'short')).rejects.toThrow(/12 and 256 characters/);
    const encrypted = await buildEncryptedBackup(sample, 'A-long-private-backup-key-2026');
    await expect(parseBackup(encrypted)).rejects.toThrow(/12–256 character passphrase/);
  });

  it('does not export paired-player-owned profiles', async () => {
    await expect(buildBackup({
      ...sample,
      profiles: [{ ...sample.profiles[0], ownerId: 'paired-owner' }]
    })).rejects.toThrow(/owned by this browser identity/);
  });

  it('rejects unknown versions and invalid JSON', async () => {
    await expect(parseBackup('{')).rejects.toThrow(/valid JSON/);
    await expect(parseBackup(JSON.stringify({ format: 'LOVE.EXE BACKUP', version: 99, data: {} }))).rejects.toThrow(/Unsupported backup/);
  });

  it('rejects records attached to profiles that are not in the backup', async () => {
    const json = await buildBackup(sample);
    const altered = JSON.parse(json) as { data: { memories: Array<{ profileId: string }> } };
    altered.data.memories[0].profileId = 'unknown-profile';
    await expect(parseBackup(JSON.stringify(altered))).rejects.toThrow(/not associated/);
  });

  it('rejects corrupted media payloads', async () => {
    const json = await buildBackup(sample);
    const altered = JSON.parse(json) as { data: { assets: Array<{ data: string }> } };
    altered.data.assets[0].data = 'not-base64!';
    await expect(parseBackup(JSON.stringify(altered))).rejects.toThrow(/invalid or oversized media/);
  });
});
