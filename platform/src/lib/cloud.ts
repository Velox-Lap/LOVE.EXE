import { createClient } from '@supabase/supabase-js';
import type { CoupleMessage, MediaAsset, MemoryRecord, PlayerProfile, QuestionAnswer } from '../types';

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const cloudEnabled = Boolean(url && publishableKey);
const supabase = cloudEnabled ? createClient(url, publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;

export async function connectCloud(): Promise<string | null> {
  if (!supabase) return null;
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (sessionData.session?.user) return sessionData.session.user.id;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return data.user?.id ?? null;
}

export async function loadCloudData(): Promise<{ profiles: PlayerProfile[]; memories: MemoryRecord[]; answers: QuestionAnswer[] }> {
  if (!supabase) return { profiles: [], memories: [], answers: [] };
  const [profilesResult, memoriesResult, answersResult] = await Promise.all([
    supabase.from('player_profiles').select('id,owner_id,display_name,avatar_key,created_at').order('created_at'),
    supabase.from('memories').select('id,profile_id,title,body,category,visibility,created_at').order('created_at', { ascending: false }),
    supabase.from('question_answers').select('id,profile_id,question_id,answer,visibility,updated_at')
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (memoriesResult.error) throw memoriesResult.error;
  if (answersResult.error) throw answersResult.error;
  return {
    profiles: (profilesResult.data ?? []).map((row) => ({
      id: row.id, ownerId: row.owner_id, displayName: row.display_name, avatar: row.avatar_key, createdAt: row.created_at
    })),
    memories: (memoriesResult.data ?? []).map((row) => ({
      id: row.id, title: row.title, body: row.body, category: row.category,
      visibility: row.visibility, profileId: row.profile_id, createdAt: row.created_at
    })),
    answers: (answersResult.data ?? []).map((row) => ({
      id: row.id, profileId: row.profile_id, questionId: row.question_id,
      answer: typeof row.answer === 'string' ? row.answer : JSON.stringify(row.answer),
      visibility: row.visibility, updatedAt: row.updated_at
    }))
  };
}

export async function syncProfile(profile: PlayerProfile, ownerId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('player_profiles').upsert({
    id: profile.id, owner_id: ownerId, display_name: profile.displayName,
    avatar_key: profile.avatar, created_at: profile.createdAt
  });
  if (error) throw error;
}

export async function syncMemory(memory: MemoryRecord, ownerId: string, profileId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('memories').upsert({
    id: memory.id, owner_id: ownerId, profile_id: memory.profileId ?? profileId, title: memory.title,
    body: memory.body, category: memory.category, visibility: memory.visibility,
    created_at: memory.createdAt
  });
  if (error) throw error;
}

export async function removeCloudMemory(id: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('memories').delete().eq('id', id);
  if (error) throw error;
}

export async function syncAnswer(answer: QuestionAnswer, ownerId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('question_answers').upsert({
    owner_id: ownerId, profile_id: answer.profileId,
    question_id: answer.questionId, answer: answer.answer,
    visibility: answer.visibility, updated_at: answer.updatedAt
  }, { onConflict: 'profile_id,question_id' });
  if (error) throw error;
}

const CLOUD_STANDARD_UPLOAD_LIMIT = 6 * 1024 * 1024;

function mediaExtension(mimeType: string): string {
  const known: Record<string, string> = {
    'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
    'image/avif': 'avif', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac',
    'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/ogg': 'ogg', 'audio/webm': 'webm'
  };
  return known[mimeType.toLowerCase()] ?? 'media';
}

export async function uploadCloudMedia(asset: MediaAsset, ownerId: string): Promise<Pick<MediaAsset, 'ownerId' | 'visibility' | 'bucketId' | 'objectPath'>> {
  if (!supabase) throw new Error('Cloud media is unavailable.');
  if (asset.size > CLOUD_STANDARD_UPLOAD_LIMIT) throw new Error('Cloud sync currently supports media up to 6 MB per file. The original remains saved on this device.');
  if (!(asset.mimeType.startsWith('image/') || asset.mimeType.startsWith('audio/'))) throw new Error('Only image and audio media can be synced.');
  const bucketId = 'love-media';
  const objectPath = ownerId + '/' + asset.profileId + '/' + asset.id + '.' + mediaExtension(asset.mimeType);
  const { error: uploadError } = await supabase.storage.from(bucketId).upload(objectPath, asset.blob, {
    contentType: asset.mimeType,
    cacheControl: '3600',
    upsert: false
  });
  if (uploadError) throw uploadError;
  const { error: recordError } = await supabase.from('media_assets').insert({
    id: asset.id,
    owner_id: ownerId,
    profile_id: asset.profileId,
    couple_id: null,
    bucket_id: bucketId,
    object_path: objectPath,
    original_name: asset.name,
    mime_type: asset.mimeType,
    size_bytes: asset.size,
    visibility: 'private'
  });
  if (recordError) {
    await supabase.storage.from(bucketId).remove([objectPath]).catch(() => undefined);
    throw recordError;
  }
  return { ownerId, visibility: 'private', bucketId, objectPath };
}

export async function loadCloudMedia(): Promise<MediaAsset[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('media_assets')
    .select('id,owner_id,profile_id,couple_id,bucket_id,object_path,original_name,mime_type,size_bytes,visibility,created_at')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  const downloaded: Array<MediaAsset | null> = await Promise.all((data ?? []).map(async (row): Promise<MediaAsset | null> => {
    const { data: blob, error: downloadError } = await supabase!.storage.from(row.bucket_id).download(row.object_path);
    if (downloadError || !blob) return null;
    return {
      id: row.id,
      profileId: row.profile_id,
      name: row.original_name,
      mimeType: row.mime_type,
      size: Number(row.size_bytes),
      createdAt: row.created_at,
      blob,
      ownerId: row.owner_id,
      coupleId: row.couple_id ?? undefined,
      bucketId: row.bucket_id,
      objectPath: row.object_path,
      visibility: row.visibility as 'private' | 'shared'
    } satisfies MediaAsset;
  }));
  return downloaded.filter((item): item is MediaAsset => item !== null);
}

export async function updateCloudMediaVisibility(assetId: string, visibility: 'private' | 'shared', coupleId: string | null): Promise<void> {
  if (!supabase) throw new Error('Cloud media is unavailable.');
  if (visibility === 'shared' && !coupleId) throw new Error('An active pair is required before sharing media.');
  const { data, error } = await supabase.from('media_assets')
    .update({ visibility, couple_id: visibility === 'shared' ? coupleId : null })
    .eq('id', assetId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Media visibility was not changed. Check your connection and ownership.');
}

export async function deleteCloudMedia(assetId: string, bucketId: string, objectPath: string): Promise<void> {
  if (!supabase) throw new Error('Cloud media is unavailable.');
  const { error: objectError } = await supabase.storage.from(bucketId).remove([objectPath]);
  if (objectError) throw objectError;
  const { error: recordError } = await supabase.from('media_assets').delete().eq('id', assetId);
  if (recordError) throw recordError;
}

export type CoupleStatus = { coupleId: string; status: 'pending' | 'active' | 'closed'; memberCount: number };
export async function createCoupleInvite(inviteCode: string): Promise<string> {
  if (!supabase) throw new Error('Cloud sync is unavailable.');
  const { data, error } = await supabase.rpc('create_couple_invite', { p_invite_code: inviteCode });
  if (error) throw error;
  return data as string;
}
export async function joinCoupleInvite(inviteCode: string): Promise<string> {
  if (!supabase) throw new Error('Cloud sync is unavailable.');
  const { data, error } = await supabase.rpc('join_couple_invite', { p_invite_code: inviteCode });
  if (error) throw error;
  return data as string;
}
export async function loadCoupleStatus(): Promise<CoupleStatus | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('get_my_couple_status');
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : null;
  return row ? { coupleId: row.couple_id, status: row.status, memberCount: row.member_count } : null;
}

export async function leaveCouple(): Promise<string> {
  if (!supabase) throw new Error('Cloud pairing is unavailable.');
  const { data, error } = await supabase.rpc('leave_couple');
  if (error) throw error;
  return data as string;
}

import type { SharedWorldPosition } from './worldSync';
import type { WorldItemId, WorldZoneId } from './worldContent';

export async function loadCoupleWorld(coupleId: string, userId: string, zoneId: WorldZoneId): Promise<{ collected: string[]; questComplete: boolean; partner: SharedWorldPosition | null }> {
  if (!supabase) return { collected: [], questComplete: false, partner: null };
  const [stateResult, playerResult] = await Promise.all([
    supabase.from('couple_world_zone_state').select('collected_items,quest_complete').eq('couple_id', coupleId).eq('zone_id', zoneId).maybeSingle(),
    supabase.from('couple_world_players').select('user_id,profile_id,zone_id,x,y,updated_at').eq('couple_id', coupleId).eq('zone_id', zoneId).neq('user_id', userId).maybeSingle()
  ]);
  if (stateResult.error) throw stateResult.error;
  if (playerResult.error) throw playerResult.error;
  const row = playerResult.data;
  return {
    collected: stateResult.data?.collected_items ?? [],
    questComplete: Boolean(stateResult.data?.quest_complete),
    partner: row ? {
      userId: row.user_id,
      profileId: row.profile_id,
      zoneId: row.zone_id as WorldZoneId,
      x: row.x,
      y: row.y,
      updatedAt: row.updated_at
    } : null
  };
}

export async function collectCoupleWorldItem(coupleId: string, zoneId: WorldZoneId, itemId: WorldItemId): Promise<string[]> {
  if (!supabase) throw new Error('Shared world is unavailable.');
  const { data, error } = await supabase.rpc('collect_couple_world_item', {
    p_couple_id: coupleId,
    p_zone_id: zoneId,
    p_item_id: itemId
  });
  if (error) throw error;
  return Array.isArray(data) ? data as string[] : [];
}

export async function completeCoupleWorldQuest(coupleId: string, zoneId: WorldZoneId): Promise<boolean> {
  if (!supabase) throw new Error('Shared world is unavailable.');
  const { data, error } = await supabase.rpc('complete_couple_world_quest', {
    p_couple_id: coupleId,
    p_zone_id: zoneId
  });
  if (error) throw error;
  return data === true;
}

export async function syncCoupleWorldPosition(coupleId: string, userId: string, profileId: string, zoneId: WorldZoneId, x: number, y: number): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('couple_world_players').upsert({
    couple_id: coupleId,
    user_id: userId,
    profile_id: profileId,
    zone_id: zoneId,
    x,
    y,
    updated_at: new Date().toISOString()
  }, { onConflict: 'couple_id,user_id' });
  if (error) throw error;
}

export function subscribeCoupleWorld(
  coupleId: string,
  userId: string,
  zoneId: WorldZoneId,
  onItems: (items: string[]) => void,
  onQuestComplete: (complete: boolean) => void,
  onPartner: (position: SharedWorldPosition | null) => void
): () => void {
  if (!supabase) return () => undefined;
  const channel = supabase.channel('couple-world-' + coupleId + '-' + zoneId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_world_zone_state', filter: 'couple_id=eq.' + coupleId }, (payload) => {
      const row = payload.new as { zone_id?: string; collected_items?: string[]; quest_complete?: boolean } | null;
      if (row?.zone_id !== zoneId) return;
      onItems(row.collected_items ?? []);
      onQuestComplete(Boolean(row.quest_complete));
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'couple_world_players', filter: 'couple_id=eq.' + coupleId }, (payload) => {
      const row = payload.new as { user_id?: string; profile_id?: string; zone_id?: string; x?: number; y?: number; updated_at?: string } | null;
      const old = payload.old as { user_id?: string; zone_id?: string } | null;
      if (payload.eventType === 'DELETE') {
        if (old?.user_id && old.user_id !== userId && old.zone_id === zoneId) onPartner(null);
        return;
      }
      if (!row?.user_id || row.user_id === userId || row.zone_id !== zoneId || !row.profile_id || !Number.isInteger(row.x) || !Number.isInteger(row.y)) return;
      onPartner({ userId: row.user_id, profileId: row.profile_id, zoneId, x: row.x!, y: row.y!, updatedAt: row.updated_at ?? new Date().toISOString() });
    })
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}

export async function rotateCoupleInvite(inviteCode: string): Promise<string> {
  if (!supabase) throw new Error('Cloud sync is unavailable.');
  const { data, error } = await supabase.rpc('rotate_couple_invite', { p_invite_code: inviteCode });
  if (error) throw error;
  return data as string;
}

export async function loadCoupleMessages(coupleId: string): Promise<CoupleMessage[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('couple_messages')
    .select('id,couple_id,sender_id,content,created_at')
    .eq('couple_id', coupleId)
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, coupleId: row.couple_id, senderId: row.sender_id, content: row.content, createdAt: row.created_at }));
}

export async function sendCoupleMessage(coupleId: string, senderId: string, content: string): Promise<CoupleMessage> {
  if (!supabase) throw new Error('Cloud messaging is unavailable.');
  const safeContent = content.trim();
  if (!safeContent || safeContent.length > 2000) throw new Error('Messages must contain 1–2000 characters.');
  const { data, error } = await supabase.from('couple_messages')
    .insert({ couple_id: coupleId, sender_id: senderId, content: safeContent })
    .select('id,couple_id,sender_id,content,created_at')
    .single();
  if (error) throw error;
  return { id: data.id, coupleId: data.couple_id, senderId: data.sender_id, content: data.content, createdAt: data.created_at };
}

export async function deleteCoupleMessage(messageId: string): Promise<void> {
  if (!supabase) throw new Error('Cloud messaging is unavailable.');
  const { error } = await supabase.from('couple_messages').delete().eq('id', messageId);
  if (error) throw error;
}

export function subscribeCoupleMessages(coupleId: string, onMessage: (message: CoupleMessage) => void, onDelete: (messageId: string) => void): () => void {
  if (!supabase) return () => undefined;
  const channel = supabase.channel('couple-messages-' + coupleId)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_messages', filter: 'couple_id=eq.' + coupleId }, (payload) => {
      const row = payload.new as { id: string; couple_id: string; sender_id: string; content: string; created_at: string };
      onMessage({ id: row.id, coupleId: row.couple_id, senderId: row.sender_id, content: row.content, createdAt: row.created_at });
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'couple_messages', filter: 'couple_id=eq.' + coupleId }, (payload) => {
      const row = payload.old as { id?: string };
      if (row.id) onDelete(row.id);
    })
    .subscribe();
  return () => { void supabase.removeChannel(channel); };
}
