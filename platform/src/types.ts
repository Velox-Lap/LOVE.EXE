export type PlayerProfile = {
  id: string;
  displayName: string;
  avatar: string;
  createdAt: string;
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

export type AppId = 'overview' | 'memories' | 'questions' | 'games' | 'terminal' | 'settings';