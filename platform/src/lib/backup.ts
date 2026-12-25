import type { AchievementRecord, MediaAsset, MemoryRecord, PlayerProfile, QuestionAnswer, VirtualFile, WorldProgress } from '../types';

export type BackupData = {
  profiles: PlayerProfile[];
  memories: MemoryRecord[];
  answers: QuestionAnswer[];
  assets: MediaAsset[];
  virtualFiles: VirtualFile[];
  achievements: AchievementRecord[];
  worldProgress: Array<{ profileId: string; progress: WorldProgress }>;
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
      worldProgress: input.worldProgress.filter((item) => localIds.has(item.profileId)),
      activeProfileId: input.activeProfileId && localIds.has(input.activeProfileId) ? input.activeProfileId : input.profiles[0].id
    }
  };
  const json = JSON.stringify(payload);
  if (new TextEncoder().encode(json).byteLength > MAX_BACKUP_BYTES) throw new Error('The backup exceeds the 100 MB export limit.');
  return json;
}

export async function parseBackup(json: string): Promise<BackupData> {
  if (new TextEncoder().encode(json).byteLength > MAX_BACKUP_BYTES) throw new Error('Backup file exceeds the 100 MB import limit.');
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { throw new Error('This file is not valid JSON.'); }
  if (!isRecord(raw) || raw.format !== 'LOVE.EXE BACKUP' || raw.version !== 1 || !isRecord(raw.data)) {
    throw new Error('Unsupported backup format or version.');
  }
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
  const worldProgress = (data.worldProgress as unknown[]).map((entry) => {
    if (!isRecord(entry) || !isString(entry.profileId, 128) || !profileIds.has(entry.profileId) || !isRecord(entry.progress)) throw new Error('Backup contains invalid world progress.');
    const progress = entry.progress;
    if (!Number.isInteger(progress.x) || Number(progress.x) < 0 || Number(progress.x) > 11 || !Number.isInteger(progress.y) || Number(progress.y) < 0 || Number(progress.y) > 7 || !Array.isArray(progress.collected) || progress.collected.some((id) => !isString(id, 64)) || typeof progress.questComplete !== 'boolean') throw new Error('Backup contains invalid world progress.');
    return { profileId: entry.profileId, progress: progress as unknown as WorldProgress };
  });
  if (memories.length > 2000 || answers.length > 2000 || virtualFiles.length > 200 || achievements.length > 100 || worldProgress.length > 2) throw new Error('Backup exceeds a supported record limit.');
  for (const id of profileIds) {
    if (virtualFiles.filter((file) => file.profileId === id).length > 100) throw new Error('A player exceeds the 100-file workspace limit.');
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
    worldProgress,
    activeProfileId: activeProfileId as string | null
  };
}
