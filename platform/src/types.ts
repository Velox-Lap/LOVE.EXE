export type PlayerProfile = {
  id: string;
  displayName: string;
  avatar: string;
  createdAt: string;
  ownerId?: string;
};

export type MemoryRecord = {
  id: string;
  title: string;
  body: string;
  category: string;
  visibility: 'private' | 'shared';
  profileId?: string;
  createdAt: string;
};

export type CoupleMessage = { id: string; coupleId: string; senderId: string; content: string; createdAt: string };

export type AchievementRecord = { id: string; profileId: string; achievementId: string; unlockedAt: string };

export type WorldProgress = { zoneId?: 'signal-garden' | 'neon-ruins' | 'aurora-archive'; x: number; y: number; collected: string[]; questComplete: boolean; checkpoint?: { x: number; y: number }; inventory?: string[]; dialogueChoices?: Record<string, string> };

export type EventKind = 'birthday' | 'anniversary' | 'milestone' | 'custom';
export type EventRecurrence = 'once' | 'yearly';
export type PersonalEvent = { id: string; profileId: string; title: string; kind: EventKind; date: string; recurrence: EventRecurrence; reminderEnabled: boolean; lastReminderDate?: string; createdAt: string; updatedAt: string };

export type VirtualFile = { id: string; profileId: string; name: string; content: string; updatedAt: string };

export type MediaAsset = { id: string; profileId: string; name: string; mimeType: string; size: number; createdAt: string; blob: Blob; ownerId?: string; coupleId?: string; bucketId?: string; objectPath?: string; visibility?: 'private' | 'shared' };

export type AppId = 'overview' | 'events' | 'memories' | 'gallery' | 'timeline' | 'files' | 'code' | 'world' | 'database' | 'system' | 'calculator' | 'network' | 'security' | 'music' | 'chat' | 'achievements' | 'questions' | 'games' | 'terminal' | 'settings';
export type QuestionAnswer = {
  id: string;
  profileId: string;
  questionId: string;
  answer: string; // Text or a JSON-encoded structured response.
  visibility: 'private' | 'shared';
  updatedAt: string;
};
