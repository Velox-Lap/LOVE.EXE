import { createClient } from '@supabase/supabase-js';
import type { CoupleMessage, MemoryRecord, PlayerProfile, QuestionAnswer } from '../types';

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
