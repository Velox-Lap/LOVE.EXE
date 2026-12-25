import type { AchievementRecord, MediaAsset, MemoryRecord, PersonalEvent, PlayerProfile, QuestionAnswer, VirtualFile, WorldProgress } from '../types';
import { isValidDateOnly, isValidEventKind, isValidEventRecurrence } from './events';
import { isWorldZoneId, WORLD_ZONE_BY_ID, WORLD_ZONES } from './worldContent';
import type { WorldZoneId } from './worldContent';

export type BackupData = {
  profiles: PlayerProfile[];
  memories: MemoryRecord[];
  answers: QuestionAnswer[];
  assets: MediaAsset[];
  virtualFiles: VirtualFile[];
  achievements: AchievementRecord[];
  events: PersonalEvent[];
  worldProgress: Array<{ profileId: string; zoneId?: WorldZoneId; progress: WorldProgress }>;
  activeProfileId: string | null;
};

type EncodedAsset = Omit<MediaAsset, 'blob'> & { data: string };
type BackupEnvelope = {
  format: 'LOVE.EXE BACKUP';
  version: 1;
  exportedAt: string;
  data: Omit<BackupData, 'assets'> & { assets: EncodedAsset[] };
};

const MAX_BACKUP_BYTES = 100 * 1024 * 1024;
const MAX_ENCRYPTED_BACKUP_BYTES = 140 * 1024 * 1024;
const BACKUP_KDF_ITERATIONS = 310_000;
const MAX_MEDIA_BYTES = 75 * 1024 * 1024;
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_TEXT_FILE = 50_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function isString(value: unknown, max = 5000): value is string {
  return typeof value === 'string' && value.length <= max;
}
function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}
function decodeBase64(value: string): Uint8Array {
  if (value.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error('Backup contains an invalid or oversized media payload.');
  }
  const binary = atob(value);
  if (binary.length > MAX_FILE_BYTES) throw new Error('A media file exceeds the 15 MB import limit.');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export async function buildBackup(input: BackupData): Promise<string> {
  if (input.profiles.length < 1 || input.profiles.length > 2) throw new Error('A backup must contain one or two local player profiles.');
  const localIds = new Set(input.profiles.map((profile) => profile.id));
  if (input.profiles.some((profile) => profile.ownerId)) throw new Error('Backups may only contain profiles owned by this browser identity.');
  const assets: EncodedAsset[] = [];
  let mediaBytes = 0;
  for (const asset of input.assets) {
    if (!localIds.has(asset.profileId)) continue;
    if (asset.size > MAX_FILE_BYTES || !(asset.mimeType.startsWith('image/') || asset.mimeType.startsWith('audio/'))) {
      throw new Error('Only image and audio files up to 15 MB can be included.');
    }
    mediaBytes += asset.size;
    if (mediaBytes > MAX_MEDIA_BYTES) throw new Error('The combined media archive exceeds the 75 MB backup limit.');
    const bytes = new Uint8Array(await asset.blob.arrayBuffer());
    assets.push({ id: asset.id, profileId: asset.profileId, name: asset.name, mimeType: asset.mimeType, size: bytes.byteLength, createdAt: asset.createdAt, data: encodeBase64(bytes) });
  }
  const payload: BackupEnvelope = {
    format: 'LOVE.EXE BACKUP',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      profiles: input.profiles,
      memories: input.memories.filter((item) => item.profileId && localIds.has(item.profileId)),
      answers: input.answers.filter((item) => localIds.has(item.profileId)),
      assets,
      virtualFiles: input.virtualFiles.filter((item) => localIds.has(item.profileId)),
      achievements: input.achievements.filter((item) => localIds.has(item.profileId)),
      events: input.events.filter((item) => localIds.has(item.profileId)),
      worldProgress: input.worldProgress.filter((item) => localIds.has(item.profileId)),
      activeProfileId: input.activeProfileId && localIds.has(input.activeProfileId) ? input.activeProfileId : input.profiles[0].id
    }
  };
  const json = JSON.stringify(payload);
  if (new TextEncoder().encode(json).byteLength > MAX_BACKUP_BYTES) throw new Error('The backup exceeds the 100 MB export limit.');
  return json;
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function deriveBackupKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: asArrayBuffer(salt), iterations: BACKUP_KDF_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function decodeEnvelopeBytes(value: unknown, maxBytes: number, label: string): Uint8Array {
  if (!isString(value, Math.ceil(maxBytes / 3) * 4 + 8) || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error('Encrypted backup contains invalid ' + label + '.');
  }
  const binary = atob(value);
  if (binary.length > maxBytes) throw new Error('Encrypted backup ' + label + ' exceeds the supported limit.');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export async function buildEncryptedBackup(input: BackupData, passphrase: string): Promise<string> {
  if (typeof passphrase !== 'string' || passphrase.length < 12 || passphrase.length > 256) {
    throw new Error('Use a backup passphrase between 12 and 256 characters.');
  }
  if (!globalThis.crypto?.subtle) throw new Error('Secure backup encryption is unavailable in this browser.');
  const plaintext = await buildBackup(input);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(passphrase, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: asArrayBuffer(iv) }, key, asArrayBuffer(new TextEncoder().encode(plaintext)));
  const envelope = {
    format: 'LOVE.EXE BACKUP',
    version: 2,
    exportedAt: new Date().toISOString(),
    encryption: {
      kdf: 'PBKDF2-SHA-256',
      iterations: BACKUP_KDF_ITERATIONS,
      cipher: 'AES-256-GCM',
      salt: encodeBase64(salt),
      iv: encodeBase64(iv),
      ciphertext: encodeBase64(new Uint8Array(ciphertext))
    }
  };
  const json = JSON.stringify(envelope);
  if (new TextEncoder().encode(json).byteLength > MAX_ENCRYPTED_BACKUP_BYTES) {
    throw new Error('The encrypted backup exceeds the 140 MB export limit.');
  }
  return json;
}

export async function parseBackup(json: string, passphrase?: string): Promise<BackupData> {
  const inputBytes = new TextEncoder().encode(json).byteLength;
  if (inputBytes > MAX_ENCRYPTED_BACKUP_BYTES) throw new Error('Backup file exceeds the 140 MB import limit.');
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { throw new Error('This file is not valid JSON.'); }
  if (!isRecord(raw) || raw.format !== 'LOVE.EXE BACKUP') throw new Error('Unsupported backup format or version.');
  if (raw.version === 2) {
    if (!isRecord(raw.encryption)
      || raw.encryption.kdf !== 'PBKDF2-SHA-256'
      || raw.encryption.iterations !== BACKUP_KDF_ITERATIONS
      || raw.encryption.cipher !== 'AES-256-GCM') {
      throw new Error('Unsupported encrypted backup settings.');
    }
    if (!passphrase || passphrase.length < 12 || passphrase.length > 256) {
      throw new Error('Enter the 12–256 character passphrase used when this backup was created.');
    }
    if (!globalThis.crypto?.subtle) throw new Error('Secure backup decryption is unavailable in this browser.');
    const salt = decodeEnvelopeBytes(raw.encryption.salt, 16, 'salt');
    const iv = decodeEnvelopeBytes(raw.encryption.iv, 12, 'initialization vector');
    const ciphertext = decodeEnvelopeBytes(raw.encryption.ciphertext, MAX_BACKUP_BYTES + 16, 'ciphertext');
    if (salt.byteLength !== 16 || iv.byteLength !== 12 || ciphertext.byteLength < 16) throw new Error('Encrypted backup header is invalid.');
    try {
      const key = await deriveBackupKey(passphrase, salt);
      const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: asArrayBuffer(iv) }, key, asArrayBuffer(ciphertext));
      return parseBackup(new TextDecoder().decode(plaintext));
    } catch {
      throw new Error('Backup could not be decrypted. Check the passphrase or file integrity.');
    }
  }
  if (raw.version !== 1 || !isRecord(raw.data)) throw new Error('Unsupported backup format or version.');
  if (inputBytes > MAX_BACKUP_BYTES) throw new Error('Unencrypted legacy backup exceeds the 100 MB import limit.');
  const data = raw.data;
  const arrays = ['profiles', 'memories', 'answers', 'assets', 'virtualFiles', 'achievements', 'worldProgress'] as const;
  for (const key of arrays) if (!Array.isArray(data[key])) throw new Error('Backup is missing the ' + key + ' collection.');
  const profiles = data.profiles as unknown[];
  if (profiles.length < 1 || profiles.length > 2) throw new Error('Backup must contain one or two player profiles.');
  const profileIds = new Set<string>();
  for (const entry of profiles) {
    if (!isRecord(entry) || !isString(entry.id, 128) || !isString(entry.displayName, 32) || !isString(entry.avatar, 16) || !isString(entry.createdAt, 64) || entry.ownerId) {
      throw new Error('Backup contains an invalid or non-local player profile.');
    }
    if (profileIds.has(entry.id)) throw new Error('Backup contains duplicate player profile IDs.');
    profileIds.add(entry.id);
  }
  const requireOwnedProfile = (entry: unknown): Record<string, unknown> => {
    if (!isRecord(entry) || !isString(entry.profileId, 128) || !profileIds.has(entry.profileId)) throw new Error('Backup contains a record not associated with an included local profile.');
    return entry;
  };
  const memories = (data.memories as unknown[]).map((entry) => {
    const item = requireOwnedProfile(entry);
    if (!isString(item.id, 128) || !isString(item.title, 80) || !isString(item.body, 1800) || !isString(item.category, 60) || !['private', 'shared'].includes(String(item.visibility)) || !isString(item.createdAt, 64)) throw new Error('Backup contains an invalid memory record.');
    return item as unknown as MemoryRecord;
  });
  const answers = (data.answers as unknown[]).map((entry) => {
    const item = requireOwnedProfile(entry);
    if (!isString(item.id, 160) || !isString(item.questionId, 128) || !isString(item.answer, 1200) || !['private', 'shared'].includes(String(item.visibility)) || !isString(item.updatedAt, 64)) throw new Error('Backup contains an invalid question answer.');
    return item as unknown as QuestionAnswer;
  });
  const virtualFiles = (data.virtualFiles as unknown[]).map((entry) => {
    const item = requireOwnedProfile(entry);
    if (!isString(item.id, 128) || !isString(item.name, 80) || !isString(item.content, MAX_TEXT_FILE) || !isString(item.updatedAt, 64)) throw new Error('Backup contains an invalid virtual file.');
    if (item.name.toLowerCase().endsWith('.json')) { try { JSON.parse(item.content); } catch { throw new Error('A JSON file in the backup is invalid.'); } }
    return item as unknown as VirtualFile;
  });
  const achievements = (data.achievements as unknown[]).map((entry) => {
    const item = requireOwnedProfile(entry);
    if (!isString(item.id, 160) || !isString(item.achievementId, 128) || !isString(item.unlockedAt, 64)) throw new Error('Backup contains an invalid achievement record.');
    return item as unknown as AchievementRecord;
  });
  const eventsInput = Array.isArray(data.events) ? data.events as unknown[] : [];
  const events = eventsInput.map((entry) => {
    const item = requireOwnedProfile(entry);
    if (!isString(item.id, 128) || !isString(item.title, 80) || !isValidEventKind(item.kind) || !isValidDateOnly(item.date)
      || !isValidEventRecurrence(item.recurrence) || typeof item.reminderEnabled !== 'boolean'
      || (item.lastReminderDate !== undefined && item.lastReminderDate !== null && !isValidDateOnly(item.lastReminderDate))
      || !isString(item.createdAt, 64) || !isString(item.updatedAt, 64)) {
      throw new Error('Backup contains an invalid event record.');
    }
    return item as unknown as PersonalEvent;
  });
  const worldProgress = (data.worldProgress as unknown[]).map((entry) => {
    if (!isRecord(entry) || !isString(entry.profileId, 128) || !profileIds.has(entry.profileId) || !isRecord(entry.progress)) throw new Error('Backup contains invalid world progress.');
    const rawProgress = entry.progress;
    const zoneId = entry.zoneId === undefined && rawProgress.zoneId === undefined
      ? 'signal-garden'
      : (entry.zoneId ?? rawProgress.zoneId);
    if (!isWorldZoneId(zoneId) || (rawProgress.zoneId !== undefined && rawProgress.zoneId !== zoneId)) throw new Error('Backup contains an invalid world zone.');
    const zoneItemIds = new Set<string>(WORLD_ZONE_BY_ID[zoneId].items.map((item) => item.id));
    if (!Number.isInteger(rawProgress.x) || Number(rawProgress.x) < 0 || Number(rawProgress.x) > 11 || !Number.isInteger(rawProgress.y) || Number(rawProgress.y) < 0 || Number(rawProgress.y) > 7 || !Array.isArray(rawProgress.collected) || rawProgress.collected.length > 20 || rawProgress.collected.some((id) => !isString(id, 64) || !zoneItemIds.has(id)) || typeof rawProgress.questComplete !== 'boolean') throw new Error('Backup contains invalid world progress.');
    if (rawProgress.checkpoint !== undefined && (!isRecord(rawProgress.checkpoint) || !Number.isInteger(rawProgress.checkpoint.x) || Number(rawProgress.checkpoint.x) < 0 || Number(rawProgress.checkpoint.x) > 11 || !Number.isInteger(rawProgress.checkpoint.y) || Number(rawProgress.checkpoint.y) < 0 || Number(rawProgress.checkpoint.y) > 7)) throw new Error('Backup contains an invalid world checkpoint.');
    const rewardIds = new Set<string>(WORLD_ZONES.map((zone) => zone.quest.reward.id));
    const inventory = rawProgress.inventory === undefined ? [] : rawProgress.inventory;
    if (!Array.isArray(inventory) || inventory.length > 50 || inventory.some((id) => !isString(id, 80) || !rewardIds.has(id))) throw new Error('Backup contains an invalid world inventory.');
    const dialogueChoices = rawProgress.dialogueChoices === undefined ? {} : rawProgress.dialogueChoices;
    const allowedChoices = new Set<string>(WORLD_ZONE_BY_ID[zoneId].npc.choices.map((choice) => choice.id));
    if (!isRecord(dialogueChoices) || Object.keys(dialogueChoices).length > 50 || Object.entries(dialogueChoices).some(([key, value]) => !isString(key, 80) || key !== WORLD_ZONE_BY_ID[zoneId].npc.id || !isString(value, 80) || !allowedChoices.has(value))) throw new Error('Backup contains invalid world dialogue choices.');
    const progress = { ...rawProgress, zoneId, inventory, dialogueChoices } as unknown as WorldProgress;
    return { profileId: entry.profileId, zoneId, progress };
  });
  const worldKeys = new Set(worldProgress.map((entry) => entry.profileId + ':' + entry.zoneId));
  if (worldKeys.size !== worldProgress.length) throw new Error('Backup contains duplicate saves for a world zone.');
  if (memories.length > 2000 || answers.length > 2000 || virtualFiles.length > 200 || achievements.length > 100 || events.length > 500 || worldProgress.length > 6) throw new Error('Backup exceeds a supported record limit.');
  for (const id of profileIds) {
    if (virtualFiles.filter((file) => file.profileId === id).length > 100) throw new Error('A player exceeds the 100-file workspace limit.');
    if (events.filter((event) => event.profileId === id).length > 100) throw new Error('A player exceeds the 100-event limit.');
  }
  const assets: MediaAsset[] = [];
  let mediaBytes = 0;
  const perProfile = new Map<string, number>();
  for (const entry of data.assets as unknown[]) {
    const item = requireOwnedProfile(entry);
    if (!isString(item.id, 128) || !isString(item.name, 120) || !isString(item.mimeType, 120) || !isString(item.data, Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8) || !isString(item.createdAt, 64)) throw new Error('Backup contains invalid media metadata.');
    if (!(item.mimeType.startsWith('image/') || item.mimeType.startsWith('audio/'))) throw new Error('Backup contains an unsupported media type.');
    const bytes = decodeBase64(item.data);
    if (Number(item.size) !== bytes.byteLength) throw new Error('Backup media size metadata does not match its content.');
    mediaBytes += bytes.byteLength;
    if (mediaBytes > MAX_MEDIA_BYTES) throw new Error('The combined media archive exceeds the 75 MB import limit.');
    const count = (perProfile.get(item.profileId as string) ?? 0) + 1;
    perProfile.set(item.profileId as string, count);
    if (count > 50) throw new Error('A player exceeds the 50-file gallery limit.');
    assets.push({ id: item.id, profileId: item.profileId as string, name: item.name, mimeType: item.mimeType, size: bytes.byteLength, createdAt: item.createdAt, blob: new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: item.mimeType }) });
  }
  const activeProfileId = data.activeProfileId;
  if (activeProfileId !== null && (!isString(activeProfileId, 128) || !profileIds.has(activeProfileId))) throw new Error('Backup has an invalid active player reference.');
  return {
    profiles: profiles as PlayerProfile[],
    memories,
    answers,
    assets,
    virtualFiles,
    achievements,
    events,
    worldProgress,
    activeProfileId: activeProfileId as string | null
  };
}
