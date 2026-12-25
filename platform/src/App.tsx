import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { storage } from './lib/storage';
import { cloudEnabled, connectCloud, loadCloudData, removeCloudMemory, syncAnswer, syncMemory, syncProfile, createCoupleInvite, joinCoupleInvite, loadCoupleStatus, rotateCoupleInvite, loadCoupleMessages, sendCoupleMessage, deleteCoupleMessage, subscribeCoupleMessages, loadCloudMedia, uploadCloudMedia, updateCloudMediaVisibility, deleteCloudMedia, leaveCouple, loadCoupleWorld, collectCoupleWorldFragment, syncCoupleWorldPosition, subscribeCoupleWorld } from './lib/cloud';
import type { AchievementRecord, AppId, CoupleMessage, MediaAsset, MemoryRecord, PersonalEvent, PlayerProfile, QuestionAnswer, VirtualFile, WorldProgress } from './types';
import { QUESTION_BANK, QUESTION_CATEGORIES } from './data/questions';
import { createSequence, isAuthBurstSignal, matchesSequence, sequenceLengthForDifficulty } from './lib/gameLogic';
import type { SequenceDifficulty } from './lib/gameLogic';
import { completeWorldQuestAtBeacon, stepWorld } from './lib/worldLogic';
import { returnToWorldCheckpoint, setWorldCheckpoint } from './lib/worldCheckpoint';
import { buildEncryptedBackup, parseBackup } from './lib/backup';
import { createVoiceMessageMarker, parseVoiceMessageMarker } from './lib/voice';
import { mergeWorldFragments } from './lib/worldSync';
import { allPairsFound, createMemoryDeck, isMatchingPair } from './lib/memoryGame';
import type { MemoryCard } from './lib/memoryGame';
import { dateKey, getNextOccurrence, isValidDateOnly, sortEventsByNextOccurrence } from './lib/events';
import type { SharedWorldPosition } from './lib/worldSync';
import type { BackupData } from './lib/backup';

const APP_ITEMS: { id: AppId; label: string; icon: string; hint: string }[] = [
  { id: 'overview', label: 'System Overview', icon: '◈', hint: 'Your digital world at a glance' },
  { id: 'events', label: 'Events & Reminders', icon: '◷', hint: 'Private dates and opt-in in-app reminders' },
  { id: 'memories', label: 'Memory Archive', icon: '▧', hint: 'Private notes and shared moments' },
  { id: 'gallery', label: 'Media Gallery', icon: '▣', hint: 'Private cloud media with opt-in sharing' },
  { id: 'music', label: 'Music Player', icon: '♫', hint: 'Play audio files from your local gallery' },
  { id: 'timeline', label: 'Memory Timeline', icon: '◷', hint: 'A chronological view of saved moments' },
  { id: 'files', label: 'File Manager', icon: '▤', hint: 'Manage files inside your virtual workspace' },
  { id: 'code', label: 'Code Studio', icon: '</>', hint: 'Edit code files in a local workspace' },
  { id: 'world', label: 'Pixel World', icon: '✧', hint: 'Explore a small persistent RPG world' },
  { id: 'database', label: 'Database Explorer', icon: '▦', hint: 'Inspect local records in read-only mode' },
  { id: 'system', label: 'System Monitor', icon: '◫', hint: 'View simulated workspace activity' },
  { id: 'calculator', label: 'Calculator', icon: '∑', hint: 'A compact arithmetic workstation' },
  { id: 'network', label: 'Network Monitor', icon: '⌁', hint: 'Inspect synthetic network events' },
  { id: 'security', label: 'Security Center', icon: '⬡', hint: 'Review privacy and platform safeguards' },
  { id: 'chat', label: 'Private Messages', icon: '✉', hint: 'Send private text and voice messages to your paired player' },
  { id: 'achievements', label: 'Achievements', icon: '✧', hint: 'Milestones and collectible progress' },
  { id: 'questions', label: 'Question Bank', icon: '⌕', hint: 'Discover each other, one prompt at a time' },
  { id: 'games', label: 'Arcade Lab', icon: '⌘', hint: 'Small games and technology challenges' },
  { id: 'terminal', label: 'Terminal', icon: '>_', hint: 'A safe, app-scoped command interface' },
  { id: 'settings', label: 'System Settings', icon: '⚙', hint: 'Profiles, privacy and local data' }
];

const DAILY_QUESTIONS = [
  'What small thing can instantly improve an ordinary day?',
  'Which place would you like to explore together?',
  'What skill would you enjoy learning this year?',
  'Which fictional world would you visit for one day?',
  'What kind of music helps you focus?'
];

const makeId = () => crypto.randomUUID();
const WORLD_WIDTH = 12;
const WORLD_HEIGHT = 8;
const WORLD_BLOCKS = new Set(['4,0','4,1','4,2','4,3','8,2','8,3','8,4','8,5','1,6','2,6','3,6','9,6','10,6']);
const WORLD_ITEMS = [
  { id: 'memory-shard', x: 3, y: 2, glyph: '◆', label: 'Memory Shard' },
  { id: 'signal-core', x: 9, y: 1, glyph: '✦', label: 'Signal Core' },
  { id: 'dream-fragment', x: 7, y: 6, glyph: '◇', label: 'Dream Fragment' }
];
const DEFAULT_WORLD: WorldProgress = { x: 1, y: 1, collected: [], questComplete: false, checkpoint: { x: 1, y: 1 } };
const readArrayAnswer = (value: string): string[] => { try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []; } catch { return []; } };
const displayAnswer = (question: (typeof QUESTION_BANK)[number], value?: string) => {
  if (!value) return '';
  if (question.type === 'multi_choice' || question.type === 'ranking') return readArrayAnswer(value).join(question.type === 'ranking' ? ' → ' : ' · ');
  return value;
};
function AssetPreview({ asset }: { asset: MediaAsset }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(asset.blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [asset.blob]);
  if (!src) return <div className="asset-preview-loading">LOADING MEDIA…</div>;
  return asset.mimeType.startsWith('image/') ? <img src={src} alt={asset.name} loading="lazy" /> : <audio src={src} controls preload="metadata" />;
}

const makeProfile = (displayName: string, avatar: string): PlayerProfile => ({
  id: makeId(), displayName, avatar, createdAt: new Date().toISOString()
});

export default function App() {
  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<PlayerProfile | null>(null);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [virtualFiles, setVirtualFiles] = useState<VirtualFile[]>([]);
  const [achievementRecords, setAchievementRecords] = useState<AchievementRecord[]>([]);
  const [events, setEvents] = useState<PersonalEvent[]>([]);
  const [eventTitle, setEventTitle] = useState('');
  const [eventEditingId, setEventEditingId] = useState<string | null>(null);
  const [eventDate, setEventDate] = useState(() => dateKey(new Date()));
  const [todayKey, setTodayKey] = useState(() => dateKey(new Date()));
  const [eventKind, setEventKind] = useState<PersonalEvent['kind']>('custom');
  const [eventRecurrence, setEventRecurrence] = useState<PersonalEvent['recurrence']>('yearly');
  const [eventReminderEnabled, setEventReminderEnabled] = useState(true);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [fileNameDraft, setFileNameDraft] = useState('untitled.txt');
  const [fileContentDraft, setFileContentDraft] = useState('');
  const [worldProgress, setWorldProgress] = useState<WorldProgress>(DEFAULT_WORLD);
  const [sharedWorldCollected, setSharedWorldCollected] = useState<string[]>([]);
  const [partnerWorldPosition, setPartnerWorldPosition] = useState<SharedWorldPosition | null>(null);
  const [worldSyncStatus, setWorldSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'offline'>('local');
  const worldPositionTimerRef = useRef<number | null>(null);
  const [worldMessage, setWorldMessage] = useState('Find the three fragments and return to the central beacon.');
  const [databaseTable, setDatabaseTable] = useState('profiles');
  const [calcLeft, setCalcLeft] = useState('12');
  const [calcRight, setCalcRight] = useState('3');
  const [calcOperator, setCalcOperator] = useState('+');
  const [calcResult, setCalcResult] = useState('15');
  const [networkFilter, setNetworkFilter] = useState<'all' | 'info' | 'warning'>('all');
  const [coupleMessages, setCoupleMessages] = useState<CoupleMessage[]>([]);
  const [messageDraft, setMessageDraft] = useState('');
  const [messageBusy, setMessageBusy] = useState(false);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);
  const voiceTimerRef = useRef<number | null>(null);
  const [answers, setAnswers] = useState<QuestionAnswer[]>([]);
  const [questionCategory, setQuestionCategory] = useState<string>('All');
  const [selectedQuestionId, setSelectedQuestionId] = useState(QUESTION_BANK[0].id);
  const [answerDraft, setAnswerDraft] = useState('');
  const [answerVisibility, setAnswerVisibility] = useState<'private' | 'shared'>('private');
  const [activeApp, setActiveApp] = useState<AppId>('overview');
  const [booted, setBooted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileName, setProfileName] = useState('');
  const [memoryTitle, setMemoryTitle] = useState('');
  const [memoryBody, setMemoryBody] = useState('');
  const [memoryVisibility, setMemoryVisibility] = useState<'private' | 'shared'>('private');
  const [terminalInput, setTerminalInput] = useState('');
  const [terminalLines, setTerminalLines] = useState<string[]>(['LOVE.EXE PLATFORM SHELL 0.1.0', 'Type help to list available commands.']);
  const [toast, setToast] = useState('');
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'connecting' | 'connected' | 'offline'>(cloudEnabled ? 'connecting' : 'offline');
  const [pairStatus, setPairStatus] = useState<{ coupleId: string; status: 'pending' | 'active' | 'closed'; memberCount: number } | null>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [pairBusy, setPairBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [backupCandidate, setBackupCandidate] = useState<{ name: string; data: BackupData } | null>(null);
  const [sequenceTarget, setSequenceTarget] = useState<number[]>([]);
  const [sequenceDifficulty, setSequenceDifficulty] = useState<SequenceDifficulty>('normal');
  const sequenceHideTimerRef = useRef<number | null>(null);
  const [sequenceVisible, setSequenceVisible] = useState(false);
  const [sequenceInput, setSequenceInput] = useState('');
  const [sequenceResult, setSequenceResult] = useState('Initialize a sequence challenge.');
  const [labChoice, setLabChoice] = useState('');
  const [labSolved, setLabSolved] = useState(false);
  const [memoryDeck, setMemoryDeck] = useState<MemoryCard[]>([]);
  const [memoryOpenCards, setMemoryOpenCards] = useState<string[]>([]);
  const [memoryMatchedPairs, setMemoryMatchedPairs] = useState<string[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryLocked, setMemoryLocked] = useState(false);
  const memoryMismatchTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (sequenceHideTimerRef.current !== null) window.clearTimeout(sequenceHideTimerRef.current);
    if (memoryMismatchTimerRef.current !== null) window.clearTimeout(memoryMismatchTimerRef.current);
    if (voiceTimerRef.current !== null) window.clearTimeout(voiceTimerRef.current);
    if (worldPositionTimerRef.current !== null) window.clearTimeout(worldPositionTimerRef.current);
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
    recordingStreamRef.current = null;
  }, []);

  useEffect(() => {
    const refreshDate = () => {
      const next = dateKey(new Date());
      setTodayKey((current) => current === next ? current : next);
    };
    const interval = window.setInterval(refreshDate, 60_000);
    document.addEventListener('visibilitychange', refreshDate);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshDate);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function initialize() {
      try {
        const [localProfiles, localMemories, localAnswers, activeId, localAssets, localVirtualFiles, localAchievements, localEvents] = await Promise.all([
          storage.listProfiles(), storage.listMemories(), storage.listAnswers(), storage.getActiveProfile(), storage.listAssets(), storage.listVirtualFiles(), storage.listAchievements(), storage.listEvents()
        ]);
        let mergedProfiles = localProfiles;
        let mergedMemories = localMemories;
        let mergedAnswers = localAnswers;
        try {
          const ownerId = await connectCloud();
          if (ownerId) {
            if (!mounted) return;
            setCloudUserId(ownerId);
            setCloudStatus('connected');
            const remote = await loadCloudData();
            const pair = await loadCoupleStatus();
            if (mounted) setPairStatus(pair);
            const profileMap = new Map([...remote.profiles, ...localProfiles].map((item) => [item.id, item]));
            const memoryMap = new Map([...remote.memories, ...localMemories].map((item) => [item.id, item]));
            mergedProfiles = [...profileMap.values()];
            mergedMemories = [...memoryMap.values()];
            const normalizedRemoteAnswers = remote.answers.map((item) => ({ ...item, id: item.profileId + ':' + item.questionId }));
            const answerMap = new Map([...normalizedRemoteAnswers, ...localAnswers].map((item) => [item.id, item]));
            mergedAnswers = [...answerMap.values()];
            // Only push records loaded from this browser's local store. Remote paired-player
            // records are read-only and must never be re-upserted under the current owner.
            await Promise.all(localProfiles.map((item) => syncProfile(item, ownerId)));
            await Promise.all(localMemories.filter((item) => item.profileId || localProfiles[0]).map((item) => syncMemory(item, ownerId, item.profileId ?? localProfiles[0].id)));
            await Promise.all(localAnswers.filter((item) => localProfiles.some((profile) => profile.id === item.profileId)).map((item) => syncAnswer(item, ownerId)));
          }
        } catch {
          if (mounted) { setCloudUserId(null); setCloudStatus('offline'); }
        }
        if (!mounted) return;
        setProfiles(mergedProfiles);
        setMemories(mergedMemories.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        setAnswers(mergedAnswers);
        setAssets(localAssets);
        setVirtualFiles(localVirtualFiles);
        setAchievementRecords(localAchievements);
        setEvents(localEvents);
        setActiveProfile(mergedProfiles.find((profile) => profile.id === activeId && !profile.ownerId) ?? mergedProfiles.find((profile) => !profile.ownerId) ?? null);
      } catch {
        if (mounted) setToast('Local database is unavailable. Use a modern browser with site storage enabled.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void initialize();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!cloudUserId) return () => { active = false; };
    void loadCloudMedia().then((remoteAssets) => {
      if (!active) return;
      setAssets((current) => {
        const byId = new Map(current.map((asset) => [asset.id, asset]));
        for (const remote of remoteAssets) {
          const existing = byId.get(remote.id);
          byId.set(remote.id, existing ? {
            ...remote,
            ...existing,
            ownerId: remote.ownerId,
            coupleId: remote.coupleId,
            bucketId: remote.bucketId,
            objectPath: remote.objectPath,
            visibility: remote.visibility
          } : remote);
        }
        return [...byId.values()];
      });
    }).catch(() => { if (active) showToast('Cloud media could not be loaded. Local files remain available.'); });
    return () => { active = false; };
  }, [cloudUserId, pairStatus?.coupleId, pairStatus?.status]);

  useEffect(() => {
    let active = true;
    setWorldProgress(DEFAULT_WORLD);
    if (activeProfile) {
      void storage.getWorldProgress(activeProfile.id).then((saved) => {
        if (active) setWorldProgress(saved ?? DEFAULT_WORLD);
      }).catch(() => { if (active) setWorldMessage('World progress could not be loaded from local storage.'); });
    }
    return () => { active = false; };
  }, [activeProfile?.id]);

  useEffect(() => {
    const coupleId = pairStatus?.status === 'active' ? pairStatus.coupleId : null;
    if (!coupleId || !cloudUserId) {
      setSharedWorldCollected([]);
      setPartnerWorldPosition(null);
      setWorldSyncStatus('local');
      return;
    }
    let active = true;
    setWorldSyncStatus('syncing');
    const unsubscribe = subscribeCoupleWorld(
      coupleId,
      cloudUserId,
      (fragments) => setSharedWorldCollected(mergeWorldFragments(fragments)),
      (position) => setPartnerWorldPosition(position)
    );
    void loadCoupleWorld(coupleId, cloudUserId).then(({ collected, partner }) => {
      if (!active) return;
      setSharedWorldCollected(mergeWorldFragments(collected));
      setPartnerWorldPosition(partner);
      setWorldSyncStatus('synced');
    }).catch(() => {
      if (active) setWorldSyncStatus('offline');
    });
    return () => { active = false; unsubscribe(); };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId]);

  useEffect(() => {
    const coupleId = pairStatus?.status === 'active' ? pairStatus.coupleId : null;
    if (!coupleId || !cloudUserId || worldProgress.collected.length === 0) return;
    let active = true;
    void Promise.all(worldProgress.collected.map((fragment) =>
      collectCoupleWorldFragment(coupleId, fragment as 'memory-shard' | 'signal-core' | 'dream-fragment')
    )).then((results) => {
      if (active) setSharedWorldCollected((current) => mergeWorldFragments(current, ...results, worldProgress.collected));
    }).catch(() => {
      if (active) setWorldSyncStatus('offline');
    });
    return () => { active = false; };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId, worldProgress.collected.join(',')]);

  useEffect(() => {
    const coupleId = pairStatus?.status === 'active' ? pairStatus.coupleId : null;
    if (!coupleId || !cloudUserId || !activeProfile || loading) return;
    if (worldPositionTimerRef.current !== null) window.clearTimeout(worldPositionTimerRef.current);
    worldPositionTimerRef.current = window.setTimeout(() => {
      worldPositionTimerRef.current = null;
      void syncCoupleWorldPosition(coupleId, cloudUserId, activeProfile.id, worldProgress.x, worldProgress.y)
        .then(() => setWorldSyncStatus((current) => current === 'offline' ? current : 'synced'))
        .catch(() => setWorldSyncStatus('offline'));
    }, 300);
    return () => {
      if (worldPositionTimerRef.current !== null) {
        window.clearTimeout(worldPositionTimerRef.current);
        worldPositionTimerRef.current = null;
      }
    };
  }, [pairStatus?.coupleId, pairStatus?.status, cloudUserId, activeProfile?.id, loading, worldProgress.x, worldProgress.y]);

  const syntheticNetworkEvents = [
    { id: 'evt-01', time: '12:00:01', source: 'LOCAL CLIENT', destination: 'SUPABASE AUTH', event: 'Anonymous session status check', severity: 'info', status: 'SIMULATED' },
    { id: 'evt-02', time: '12:00:04', source: 'LOCAL CLIENT', destination: 'PLAYER PROFILES', event: 'Owner-scoped profile query', severity: 'info', status: 'SIMULATED' },
    { id: 'evt-03', time: '12:00:07', source: 'DATABASE POLICY', destination: 'MEMORY ARCHIVE', event: 'Private memory excluded from paired read', severity: 'warning', status: 'SIMULATED' },
    { id: 'evt-04', time: '12:00:10', source: 'DATABASE POLICY', destination: 'QUESTION ANSWERS', event: 'Shared-only paired read filter applied', severity: 'info', status: 'SIMULATED' },
    { id: 'evt-05', time: '12:00:13', source: 'TRAINING NODE 04', destination: 'LAB SANDBOX', event: 'Synthetic authentication burst flagged', severity: 'warning', status: 'TRAINING DATA' },
    { id: 'evt-06', time: '12:00:16', source: 'LOCAL MEDIA', destination: 'INDEXEDDB', event: 'Media file stored on this device only', severity: 'info', status: 'LOCAL' }
  ];
  const visibleNetworkEvents = syntheticNetworkEvents.filter((event) => networkFilter === 'all' || event.severity === networkFilter);

  const dailyQuestion = useMemo(() => DAILY_QUESTIONS[new Date().getDate() % DAILY_QUESTIONS.length], []);
  const visibleQuestions = useMemo(() => QUESTION_BANK.filter((question) => questionCategory === 'All' || question.category === questionCategory), [questionCategory]);
  const selectedQuestion = QUESTION_BANK.find((question) => question.id === selectedQuestionId) ?? QUESTION_BANK[0];
  const activeAnswer = answers.find((answer) => answer.profileId === activeProfile?.id && answer.questionId === selectedQuestion.id);
  const activeMemories = memories.filter((memory) => memory.profileId === activeProfile?.id);
  const sharedMemories = memories.filter((memory) => pairStatus?.status === 'active' && memory.visibility === 'shared' && memory.profileId !== activeProfile?.id && profiles.some((profile) => profile.id === memory.profileId && profile.ownerId && profile.ownerId !== cloudUserId));
  const activeAssets = assets.filter((asset) => asset.profileId === activeProfile?.id).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const activeEvents = events.filter((event) => event.profileId === activeProfile?.id);
  const scheduledEvents = sortEventsByNextOccurrence(activeEvents);
  const sharedAssets = assets.filter((asset) => pairStatus?.status === 'active' && asset.visibility === 'shared' && asset.coupleId === pairStatus.coupleId && asset.ownerId && asset.ownerId !== cloudUserId).sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const galleryAssets = [...activeAssets, ...sharedAssets].sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const activeVirtualFiles = virtualFiles.filter((file) => file.profileId === activeProfile?.id).sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
  const activeAnswers = answers.filter((answer) => answer.profileId === activeProfile?.id);
  const localProfiles = profiles.filter((profile) => !profile.ownerId || profile.ownerId === cloudUserId);
  const databaseTables = [
    { id: 'profiles', label: 'player_profiles', rows: localProfiles.map(({ id, displayName, avatar, createdAt }) => ({ id, displayName, avatar, createdAt })) },
    { id: 'memories', label: 'memories', rows: activeMemories.map(({ id, title, category, visibility, createdAt }) => ({ id, title, category, visibility, createdAt })) },
    { id: 'answers', label: 'question_answers', rows: activeAnswers.map(({ id, questionId, answer, visibility, updatedAt }) => ({ id, questionId, answer, visibility, updatedAt })) },
    { id: 'media', label: 'media_assets', rows: activeAssets.map(({ id, name, mimeType, size, createdAt }) => ({ id, name, mimeType, size, createdAt })) },
    { id: 'files', label: 'virtual_files', rows: activeVirtualFiles.map(({ id, name, content, updatedAt }) => ({ id, name, contentPreview: content.slice(0, 180), updatedAt })) }
  ];
  const selectedDatabaseTable = databaseTables.find((table) => table.id === databaseTable) ?? databaseTables[0];
  const activityTotal = localProfiles.length + activeMemories.length + activeAnswers.length + activeAssets.length + activeVirtualFiles.length;
  const simulatedMetrics = [
    { label: 'PROFILE INDEX', value: Math.min(100, localProfiles.length * 30) },
    { label: 'MEMORY CACHE', value: Math.min(100, activeMemories.length * 8) },
    { label: 'QUESTION INDEX', value: Math.min(100, activeAnswers.length * 4) },
    { label: 'MEDIA CATALOG', value: Math.min(100, activeAssets.length * 10) },
    { label: 'VIRTUAL FILES', value: Math.min(100, activeVirtualFiles.length * 12) }
  ];
  const timelineItems = [
    ...activeMemories.map((memory) => ({ id: memory.id, kind: 'memory' as const, title: memory.title, detail: memory.body, createdAt: memory.createdAt })),
    ...activeAssets.map((asset) => ({ id: asset.id, kind: 'asset' as const, title: asset.name, detail: asset.mimeType, createdAt: asset.createdAt }))
  ].sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const achievementCandidates = useMemo(() => [
    { id: 'first-profile', title: 'First Boot', detail: 'Create your first player profile.', eligible: profiles.some((profile) => !profile.ownerId || profile.ownerId === cloudUserId) },
    { id: 'first-memory', title: 'Memory Fragment', detail: 'Save your first written memory.', eligible: activeMemories.length >= 1 },
    { id: 'five-memories', title: 'Archive Keeper', detail: 'Collect five written memories.', eligible: activeMemories.length >= 5 },
    { id: 'first-answer', title: 'Curious Mind', detail: 'Answer your first question.', eligible: activeAnswers.length >= 1 },
    { id: 'ten-answers', title: 'Signal Explorer', detail: 'Answer ten questions.', eligible: activeAnswers.length >= 10 },
    { id: 'twenty-five-answers', title: 'Deep Connection', detail: 'Answer twenty-five questions.', eligible: activeAnswers.length >= 25 },
    { id: 'first-photo', title: 'Visual Archive', detail: 'Add your first photo or audio file.', eligible: activeAssets.length >= 1 },
    { id: 'five-media', title: 'Curator', detail: 'Collect five media files.', eligible: activeAssets.length >= 5 },
    { id: 'paired', title: 'Two Signals', detail: 'Connect a second player account.', eligible: pairStatus?.status === 'active' }
  ], [profiles, cloudUserId, activeMemories.length, activeAnswers.length, activeAssets.length, pairStatus?.status]);
  const earnedAchievementIds = useMemo(() => new Set(achievementRecords.filter((record) => record.profileId === activeProfile?.id).map((record) => record.achievementId)), [achievementRecords, activeProfile?.id]);

  useEffect(() => {
    if (!activeProfile || activeEvents.length === 0) return;
    const today = todayKey;
    const todayDate = new Date(today + 'T00:00:00');
    const due = activeEvents.filter((event) => event.reminderEnabled && event.lastReminderDate !== today && getNextOccurrence(event, todayDate)?.daysUntil === 0);
    if (due.length === 0) return;
    const updatedAt = new Date().toISOString();
    const dueIds = new Set(due.map((event) => event.id));
    const updated = activeEvents.map((event) => dueIds.has(event.id) ? { ...event, lastReminderDate: today, updatedAt } : event);
    setEvents((current) => [...current.filter((event) => event.profileId !== activeProfile.id), ...updated]);
    void Promise.all(updated.filter((event) => dueIds.has(event.id)).map((event) => storage.saveEvent(event)))
      .catch(() => setToast('A due reminder was shown, but its reminder state could not be saved.'));
    setToast(due.length === 1 ? 'Reminder: ' + due[0].title + ' is today.' : 'Reminders: ' + due.length + ' saved events are today.');
  }, [activeProfile?.id, events, todayKey]);
  const unlockedAchievements = useMemo(() => achievementCandidates.map(({ eligible, ...item }) => ({ ...item, unlocked: eligible || earnedAchievementIds.has(item.id) })), [achievementCandidates, earnedAchievementIds]);

  useEffect(() => {
    if (!activeProfile) return;
    const newlyEarned = achievementCandidates.filter((item) => item.eligible && !earnedAchievementIds.has(item.id));
    if (newlyEarned.length === 0) return;
    const records = newlyEarned.map((item) => ({ id: activeProfile.id + ':' + item.id, profileId: activeProfile.id, achievementId: item.id, unlockedAt: new Date().toISOString() }));
    setAchievementRecords((current) => {
      const existing = new Set(current.map((record) => record.id));
      return [...current, ...records.filter((record) => !existing.has(record.id))];
    });
    void Promise.all(records.map((record) => storage.saveAchievement(record))).catch(() => showToast('Achievement unlocked, but local save failed.'));
  }, [activeProfile?.id, achievementCandidates, earnedAchievementIds]);

  useEffect(() => {
    if (!visibleQuestions.some((question) => question.id === selectedQuestionId) && visibleQuestions[0]) setSelectedQuestionId(visibleQuestions[0].id);
  }, [visibleQuestions, selectedQuestionId]);

  useEffect(() => {
    setAnswerDraft(activeAnswer?.answer ?? (selectedQuestion.type === 'ranking' ? JSON.stringify(selectedQuestion.options ?? []) : selectedQuestion.type === 'multi_choice' ? '[]' : selectedQuestion.type === 'scale' ? '3' : ''));
    setAnswerVisibility(activeAnswer?.visibility ?? 'private');
  }, [activeAnswer?.id, activeProfile?.id, selectedQuestion.id]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2800);
  };

  useEffect(() => {
    const coupleId = pairStatus?.status === 'active' ? pairStatus.coupleId : null;
    if (!coupleId) { setCoupleMessages([]); return; }
    let mounted = true;
    const unsubscribe = subscribeCoupleMessages(coupleId, (message) => {
      setCoupleMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message].sort((x, y) => x.createdAt.localeCompare(y.createdAt)));
      if (parseVoiceMessageMarker(message.content)) {
        void loadCloudMedia().then((remoteAssets) => {
          setAssets((current) => {
            const byId = new Map(current.map((asset) => [asset.id, asset]));
            for (const remote of remoteAssets) byId.set(remote.id, { ...byId.get(remote.id), ...remote });
            return [...byId.values()];
          });
        }).catch(() => showToast('A voice attachment could not be loaded.'));
      }
    }, (messageId) => {
      setCoupleMessages((current) => current.filter((item) => item.id !== messageId));
    });
    void loadCoupleMessages(coupleId).then((loaded) => {
      if (mounted) setCoupleMessages((current) => [...new Map([...loaded, ...current].map((item) => [item.id, item])).values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt)));
    }).catch(() => { if (mounted) showToast('Could not load private messages.'); });
    return () => { mounted = false; unsubscribe(); };
  }, [pairStatus?.coupleId, pairStatus?.status]);

  async function createInvite() {
    if (!cloudUserId || pairBusy) return;
    setPairBusy(true);
    try {
      const code = crypto.randomUUID().replace(/-/g, '');
      if (pairStatus?.status === 'pending') await rotateCoupleInvite(code);
      else await createCoupleInvite(code);
      setInviteCode(code);
      setPairStatus({ coupleId: '', status: 'pending', memberCount: 1 });
      showToast('One-time invite created. Share it only with the intended person.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not create invite.');
    } finally { setPairBusy(false); }
  }

  async function disconnectPair() {
    if (!cloudUserId || pairStatus?.status !== 'active' || pairBusy) return;
    const confirmed = window.confirm('Disconnect this pair? The other account will immediately lose access to your shared cloud records. Your own local files and memories will remain.');
    if (!confirmed) return;
    setPairBusy(true);
    try {
      await leaveCouple();
      const updatedPair = await loadCoupleStatus();
      const localProfileIds = new Set(profiles.filter((profile) => !profile.ownerId || profile.ownerId === cloudUserId).map((profile) => profile.id));
      setProfiles((current) => current.filter((profile) => !profile.ownerId || profile.ownerId === cloudUserId));
      setMemories((current) => current.filter((memory) => !memory.profileId || localProfileIds.has(memory.profileId)));
      setAnswers((current) => current.filter((answer) => localProfileIds.has(answer.profileId)));
      setAssets((current) => current.filter((asset) => !asset.ownerId || asset.ownerId === cloudUserId));
      setCoupleMessages([]);
      setInviteCode('');
      setPairStatus(updatedPair);
      showToast('Pair disconnected. Your local data remains; the former partner can no longer read shared cloud records.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not disconnect this pair.');
    } finally {
      setPairBusy(false);
    }
  }

  async function joinInvite(event: FormEvent) {
    event.preventDefault();
    const code = joinCode.trim().toLowerCase();
    if (!cloudUserId || pairBusy || !/^[a-f0-9]{32}$/.test(code)) {
      showToast('Enter the complete 32-character invite code.');
      return;
    }
    setPairBusy(true);
    try {
      await joinCoupleInvite(code);
      setInviteCode('');
      setJoinCode('');
      const [pair, remote] = await Promise.all([loadCoupleStatus(), loadCloudData()]);
      setPairStatus(pair);
      setProfiles((current) => [...new Map([...current, ...remote.profiles].map((item) => [item.id, item])).values()]);
      setMemories((current) => [...new Map([...current, ...remote.memories].map((item) => [item.id, item])).values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      const normalized = remote.answers.map((item) => ({ ...item, id: item.profileId + ':' + item.questionId }));
      setAnswers((current) => [...new Map([...current, ...normalized].map((item) => [item.id, item])).values()]);
      showToast('Pair connected. Only records explicitly marked shared can be viewed.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Invite could not be used.');
    } finally { setPairBusy(false); }
  }

  async function createProfile(event: FormEvent) {
    event.preventDefault();
    const name = profileName.trim().slice(0, 32);
    if (!name) return;
    const localProfileCount = profiles.filter((item) => !item.ownerId || item.ownerId === cloudUserId).length;
    if (localProfileCount >= 2) {
      showToast('This browser identity supports two local player profiles.');
      return;
    }
    const profile = makeProfile(name, localProfileCount === 0 ? '✦' : '♡');
    await storage.saveProfile(profile);
    await storage.setActiveProfile(profile.id);
    if (cloudUserId) {
      try { await syncProfile(profile, cloudUserId); }
      catch { showToast('Saved locally. Cloud sync will retry when available.'); }
    }
    setProfiles((current) => [...current, profile]);
    setActiveProfile(profile);
    setProfileName('');
    setBooted(true);
  }

  async function switchProfile(profile: PlayerProfile) {
    if (profile.ownerId && profile.ownerId !== cloudUserId) {
      showToast('This profile belongs to the paired account and cannot be switched on this device.');
      return;
    }
    await storage.setActiveProfile(profile.id);
    setActiveProfile(profile);
    setActiveApp('overview');
  }

  function calculateResult() {
    if (!calcLeft.trim() || !calcRight.trim()) { setCalcResult('Enter both values'); return; }
    const left = Number(calcLeft);
    const right = Number(calcRight);
    if (!Number.isFinite(left) || !Number.isFinite(right)) { setCalcResult('Invalid input'); return; }
    if (calcOperator === '/' && right === 0) { setCalcResult('Cannot divide by zero'); return; }
    const result = calcOperator === '+' ? left + right : calcOperator === '-' ? left - right : calcOperator === '*' ? left * right : left / right;
    setCalcResult(Number.isFinite(result) ? String(Number(result.toPrecision(12))) : 'Result out of range');
  }

  const worldFragments = mergeWorldFragments(worldProgress.collected, sharedWorldCollected);

  function moveWorld(dx: number, dy: number) {
    if (!activeProfile) return;
    const collected = worldFragments;
    const effectiveProgress: WorldProgress = {
      ...worldProgress,
      collected,
      questComplete: worldProgress.questComplete
    };
    const result = stepWorld(effectiveProgress, dx, dy, {
      width: WORLD_WIDTH,
      height: WORLD_HEIGHT,
      blocked: WORLD_BLOCKS,
      items: WORLD_ITEMS
    });
    if (result.progress.x === worldProgress.x && result.progress.y === worldProgress.y) return;
    const nextLocalCollected = result.collectedItem
      ? mergeWorldFragments(worldProgress.collected, [result.collectedItem.id])
      : mergeWorldFragments(worldProgress.collected);
    const next: WorldProgress = {
      ...worldProgress,
      x: result.progress.x,
      y: result.progress.y,
      collected: nextLocalCollected,
      questComplete: worldProgress.questComplete
    };
    setWorldProgress(next);
    if (result.collectedItem) {
      setWorldMessage('Fragment recovered: ' + result.collectedItem.label + '.');
    } else if (collected.length === WORLD_ITEMS.length && (worldProgress.x !== next.x || worldProgress.y !== next.y)) {
      setWorldMessage('All shared fragments recovered. Return to the beacon at 6,3 and press INTERACT.');
    }
    void storage.saveWorldProgress(activeProfile.id, next).catch(() => setWorldMessage('Progress changed but could not be saved locally.'));
  }

  function setWorldCheckpointHere() {
    if (!activeProfile) return;
    const next = setWorldCheckpoint(worldProgress);
    setWorldProgress(next);
    void storage.saveWorldProgress(activeProfile.id, next)
      .then(() => setWorldMessage('CHECKPOINT // Saved at ' + next.x + ',' + next.y + '.'))
      .catch(() => setWorldMessage('Checkpoint set for this session, but local saving failed.'));
  }

  function returnToWorldCheckpointHere() {
    if (!activeProfile) return;
    const next = returnToWorldCheckpoint(worldProgress, { x: DEFAULT_WORLD.x, y: DEFAULT_WORLD.y });
    setWorldProgress(next);
    void storage.saveWorldProgress(activeProfile.id, next)
      .then(() => setWorldMessage('CHECKPOINT // Restored at ' + next.x + ',' + next.y + '.'))
      .catch(() => setWorldMessage('Checkpoint restored for this session, but local saving failed.'));
  }

  function interactWorld() {
    if (!activeProfile) return;
    if (Math.abs(worldProgress.x - 2) + Math.abs(worldProgress.y - 5) <= 1) {
      setWorldMessage('NOVA // Welcome, explorer. The world is quiet, but its memories are scattered. Recover the three fragments together.');
      return;
    }
    if (worldProgress.x === 6 && worldProgress.y === 3) {
      if (worldProgress.questComplete) {
        setWorldMessage('BEACON // Signal Garden restored. This explorer has completed the quest.');
        return;
      }
      if (worldFragments.length === WORLD_ITEMS.length) {
        const completed = completeWorldQuestAtBeacon(
          worldProgress,
          worldFragments,
          WORLD_ITEMS.map((item) => item.id),
          { x: 6, y: 3 }
        );
        setWorldProgress(completed);
        void storage.saveWorldProgress(activeProfile.id, completed)
          .catch(() => setWorldMessage('Quest completed in this session, but the local save failed. Export a backup before leaving.'));
        setWorldMessage('BEACON // Signal Garden restored. Quest complete — all three fragments have been returned.');
        return;
      }
      setWorldMessage('BEACON // ' + (WORLD_ITEMS.length - worldFragments.length) + ' fragments remain. Explore together and synchronize your discoveries.');
      return;
    }
    setWorldMessage('No interaction nearby. Move beside NOVA or the central beacon.');
  }

  useEffect(() => {
    if (activeApp !== 'world') return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT','TEXTAREA','SELECT'].includes(target.tagName)) return;
      const directions: Record<string, [number, number]> = {
        ArrowUp: [0,-1], w: [0,-1], ArrowDown: [0,1], s: [0,1],
        ArrowLeft: [-1,0], a: [-1,0], ArrowRight: [1,0], d: [1,0]
      };
      const direction = directions[event.key];
      if (direction) { event.preventDefault(); moveWorld(direction[0], direction[1]); }
      if (event.key.toLowerCase() === 'e') { event.preventDefault(); interactWorld(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeApp, activeProfile?.id, worldProgress.x, worldProgress.y, worldProgress.questComplete, sharedWorldCollected.join(',')]);

  async function createCodeFile() {
    if (!activeProfile || activeVirtualFiles.length >= 100) { showToast('Virtual workspace limit reached (100 files per profile).'); return; }
    const file: VirtualFile = { id: makeId(), profileId: activeProfile.id, name: 'main.js', content: '// LOVE.EXE Code Studio\n\nfunction greet(player) {\n  return `Welcome, ${player}!`;\n}\n\nconsole.log(greet("Explorer"));\n', updatedAt: new Date().toISOString() };
    try {
      await storage.saveVirtualFile(file);
      setVirtualFiles((current) => [...current, file]);
      setSelectedFileId(file.id); setFileNameDraft(file.name); setFileContentDraft(file.content);
    } catch { showToast('Could not create a code file.'); }
  }

  async function createVirtualFile() {
    if (!activeProfile || activeVirtualFiles.length >= 100) { showToast('Virtual workspace limit reached (100 files per profile).'); return; }
    const file: VirtualFile = { id: makeId(), profileId: activeProfile.id, name: 'untitled.txt', content: '', updatedAt: new Date().toISOString() };
    try {
      await storage.saveVirtualFile(file);
      setVirtualFiles((current) => [...current, file]);
      setSelectedFileId(file.id); setFileNameDraft(file.name); setFileContentDraft(file.content);
    } catch { showToast('Could not create a virtual file.'); }
  }

  async function saveVirtualFile() {
    const current = activeVirtualFiles.find((file) => file.id === selectedFileId);
    const name = fileNameDraft.trim().replace(/[\\/<>:"|?*]/g, '-').slice(0, 80);
    if (!current || !name) { showToast('Enter a valid file name.'); return; }
    if (name.toLowerCase().endsWith('.json')) {
      try { JSON.parse(fileContentDraft); } catch { showToast('Invalid JSON. Fix the syntax before saving.'); return; }
    }
    const updated: VirtualFile = { ...current, name, content: fileContentDraft.slice(0, 50000), updatedAt: new Date().toISOString() };
    try {
      await storage.saveVirtualFile(updated);
      setVirtualFiles((items) => items.map((file) => file.id === updated.id ? updated : file));
      showToast('Virtual file saved.');
    } catch { showToast('Could not save this virtual file.'); }
  }

  async function deleteVirtualFile(id: string) {
    if (!window.confirm('Delete this virtual file from the LOVE.EXE workspace?')) return;
    try {
      await storage.deleteVirtualFile(id);
      setVirtualFiles((items) => items.filter((file) => file.id !== id));
      if (selectedFileId === id) { setSelectedFileId(null); setFileNameDraft('untitled.txt'); setFileContentDraft(''); }
      showToast('Virtual file deleted.');
    } catch { showToast('Could not delete this virtual file.'); }
  }

  function startSequenceGame() {
    if (sequenceHideTimerRef.current !== null) window.clearTimeout(sequenceHideTimerRef.current);
    const length = sequenceLengthForDifficulty(sequenceDifficulty);
    const pattern = createSequence(length);
    const revealMs = sequenceDifficulty === 'easy' ? 4500 : sequenceDifficulty === 'normal' ? 3500 : 3000;
    setSequenceTarget(pattern);
    setSequenceInput('');
    setSequenceResult('Memorize the ' + length + '-digit sequence. It will hide shortly.');
    setSequenceVisible(true);
    sequenceHideTimerRef.current = window.setTimeout(() => {
      setSequenceVisible(false);
      sequenceHideTimerRef.current = null;
    }, revealMs);
  }

  function checkSequenceGame() {
    if (sequenceVisible || sequenceInput.length !== sequenceTarget.length || sequenceTarget.length === 0) return;
    if (matchesSequence(sequenceInput, sequenceTarget)) {
      setSequenceResult('SEQUENCE MATCHED. Challenge cleared.');
    } else {
      setSequenceResult('Not quite. Try the pattern again or generate a new one.');
    }
  }

  function submitLabAnswer() {
    if (isAuthBurstSignal(labChoice)) setLabSolved(true);
    else setLabSolved(false);
  }

  function startMemoryGame() {
    if (memoryMismatchTimerRef.current !== null) window.clearTimeout(memoryMismatchTimerRef.current);
    memoryMismatchTimerRef.current = null;
    setMemoryDeck(createMemoryDeck());
    setMemoryOpenCards([]);
    setMemoryMatchedPairs([]);
    setMemoryMoves(0);
    setMemoryLocked(false);
  }

  function revealMemoryCard(card: MemoryCard) {
    if (memoryLocked || memoryMatchedPairs.includes(card.pairId) || memoryOpenCards.includes(card.id) || memoryDeck.length === 0) return;
    if (memoryOpenCards.length === 0) {
      setMemoryOpenCards([card.id]);
      return;
    }

    const first = memoryDeck.find((item) => item.id === memoryOpenCards[0]);
    const isMatch = isMatchingPair(first, card);
    setMemoryMoves((moves) => moves + 1);
    setMemoryOpenCards((current) => [...current, card.id]);

    if (isMatch) {
      setMemoryMatchedPairs((current) => current.includes(card.pairId) ? current : [...current, card.pairId]);
      setMemoryOpenCards([]);
      return;
    }

    setMemoryLocked(true);
    memoryMismatchTimerRef.current = window.setTimeout(() => {
      setMemoryOpenCards([]);
      setMemoryLocked(false);
      memoryMismatchTimerRef.current = null;
    }, 850);
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const content = messageDraft.trim();
    if (!pairStatus || pairStatus.status !== 'active' || !cloudUserId || messageBusy || !content) return;
    if (content.length > 2000) { showToast('Messages are limited to 2,000 characters.'); return; }
    setMessageBusy(true);
    try {
      const message = await sendCoupleMessage(pairStatus.coupleId, cloudUserId, content);
      setCoupleMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message].sort((x, y) => x.createdAt.localeCompare(y.createdAt)));
      setMessageDraft('');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Message could not be sent.');
    } finally { setMessageBusy(false); }
  }

  async function sendVoiceBlob(recording: Blob) {
    if (!activeProfile || !cloudUserId || pairStatus?.status !== 'active') return;
    if (recording.size === 0) { showToast('No audio was recorded. Check microphone access and try again.'); return; }
    const mimeType = (recording.type.split(';')[0] || 'audio/webm').toLowerCase();
    const blob = new Blob([recording], { type: mimeType });
    const asset: MediaAsset = {
      id: makeId(),
      profileId: activeProfile.id,
      name: 'Voice message ' + new Date().toLocaleString(),
      mimeType,
      size: blob.size,
      createdAt: new Date().toISOString(),
      blob
    };
    try {
      await storage.saveAsset(asset);
      setAssets((current) => [asset, ...current]);
      if (blob.size > 6 * 1024 * 1024) {
        showToast('Recording saved locally, but it exceeds the 6 MB cloud voice-message limit and was not sent.');
        return;
      }
      const cloudMetadata = await uploadCloudMedia(asset, cloudUserId);
      await updateCloudMediaVisibility(asset.id, 'shared', pairStatus.coupleId);
      const sharedAsset: MediaAsset = { ...asset, ...cloudMetadata, visibility: 'shared', coupleId: pairStatus.coupleId };
      await storage.saveAsset(sharedAsset);
      setAssets((current) => current.map((item) => item.id === asset.id ? sharedAsset : item));
      const message = await sendCoupleMessage(pairStatus.coupleId, cloudUserId, createVoiceMessageMarker(asset.id));
      setCoupleMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message].sort((x, y) => x.createdAt.localeCompare(y.createdAt)));
      showToast('Voice message sent to your paired player.');
    } catch (error) {
      showToast(error instanceof Error ? 'Recording kept locally. ' + error.message : 'Recording kept locally; voice message could not be sent.');
    }
  }

  async function startVoiceRecording() {
    if (voiceRecording || voiceBusy) return;
    if (!cloudUserId || pairStatus?.status !== 'active' || !activeProfile) {
      showToast('Connect an active paired account before sending voice messages.');
      return;
    }
    if (activeAssets.length >= 50) {
      showToast('Gallery limit reached. Remove a media file before recording.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Voice recording is not supported by this browser. Use a current browser over HTTPS.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordingStreamRef.current = stream;
      voiceChunksRef.current = [];
      const mimeChoices = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const chosenMime = mimeChoices.find((mime) => MediaRecorder.isTypeSupported(mime));
      const recorder = new MediaRecorder(stream, chosenMime ? { mimeType: chosenMime } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) voiceChunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        stream.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
        setVoiceRecording(false);
        setVoiceBusy(false);
        showToast('The browser could not record audio. Check microphone permission and try again.');
      };
      recorder.onstop = () => {
        const voiceBlob = new Blob(voiceChunksRef.current, { type: recorder.mimeType || chosenMime || 'audio/webm' });
        stream.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
        setVoiceRecording(false);
        setVoiceBusy(true);
        void sendVoiceBlob(voiceBlob).finally(() => setVoiceBusy(false));
      };
      recorder.start(1000);
      setVoiceRecording(true);
      voiceTimerRef.current = window.setTimeout(() => stopVoiceRecording(), 90_000);
      showToast('Recording started. Stop to send; maximum length is 90 seconds.');
    } catch (error) {
      recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
      recordingStreamRef.current = null;
      recorderRef.current = null;
      setVoiceRecording(false);
      showToast(error instanceof Error ? error.message : 'Microphone permission was not granted.');
    }
  }

  function stopVoiceRecording() {
    if (voiceTimerRef.current !== null) {
      window.clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }

  async function removeMessage(id: string) {
    try {
      await deleteCoupleMessage(id);
      setCoupleMessages((current) => current.filter((message) => message.id !== id));
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Message could not be deleted.');
    }
  }

  async function addMedia(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!activeProfile || files.length === 0) return;
    const allowed = files.filter((file) => file.type.startsWith('image/') || file.type.startsWith('audio/'));
    const rejected = files.length - allowed.length;
    const oversized = allowed.filter((file) => file.size > 15 * 1024 * 1024);
    const accepted = allowed.filter((file) => file.size <= 15 * 1024 * 1024).slice(0, Math.max(0, 50 - activeAssets.length));
    if (accepted.length === 0) {
      showToast(rejected || oversized.length ? 'Choose image or audio files up to 15 MB each.' : 'Gallery limit reached (50 files per profile).');
      return;
    }
    try {
      const created = accepted.map((file) => ({
        id: makeId(), profileId: activeProfile.id, name: file.name.slice(0, 120),
        mimeType: file.type, size: file.size, createdAt: new Date().toISOString(), blob: file
      }));
      await Promise.all(created.map((asset) => storage.saveAsset(asset)));
      let syncedCount = 0;
      const prepared = await Promise.all(created.map(async (asset) => {
        if (!cloudUserId || asset.size > 6 * 1024 * 1024) return asset;
        try {
          const cloudMetadata = await uploadCloudMedia(asset, cloudUserId);
          syncedCount += 1;
          return { ...asset, ...cloudMetadata };
        } catch {
          return asset;
        }
      }));
      await Promise.all(prepared.map((asset) => storage.saveAsset(asset)));
      setAssets((current) => [...prepared, ...current]);
      const localOnly = prepared.length - syncedCount;
      showToast(prepared.length + ' media file(s) saved. ' + syncedCount + ' synced privately; ' + localOnly + ' remain on this device.');
    } catch {
      showToast('Could not save media. Check available browser storage.');
    }
  }

  async function syncExistingMedia(asset: MediaAsset) {
    if (!cloudUserId) { showToast('Connect cloud sync before uploading media.'); return; }
    if (asset.size > 6 * 1024 * 1024) { showToast('Cloud sync is limited to 6 MB per file. This file remains local.'); return; }
    try {
      const metadata = await uploadCloudMedia(asset, cloudUserId);
      const updated = { ...asset, ...metadata };
      await storage.saveAsset(updated);
      setAssets((current) => current.map((item) => item.id === asset.id ? updated : item));
      showToast('Media synced privately. You can choose to share it with your paired player.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not sync this media file.');
    }
  }

  async function toggleMediaVisibility(asset: MediaAsset) {
    if (!cloudUserId || asset.ownerId !== cloudUserId || !asset.objectPath) {
      showToast('Sync this file to your cloud account before changing its visibility.');
      return;
    }
    const visibility: 'private' | 'shared' = asset.visibility === 'shared' ? 'private' : 'shared';
    if (visibility === 'shared' && pairStatus?.status !== 'active') {
      showToast('An active pair is required before sharing media.');
      return;
    }
    try {
      await updateCloudMediaVisibility(asset.id, visibility, visibility === 'shared' ? pairStatus?.coupleId ?? null : null);
      const updated = { ...asset, visibility, coupleId: visibility === 'shared' ? pairStatus?.coupleId : undefined };
      await storage.saveAsset(updated);
      setAssets((current) => current.map((item) => item.id === asset.id ? updated : item));
      showToast(visibility === 'shared' ? 'Media is now shared with your paired player.' : 'Media is private again.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not change media visibility.');
    }
  }

  async function deleteMedia(id: string) {
    try {
      const asset = assets.find((item) => item.id === id);
      if (asset?.ownerId && asset.ownerId !== cloudUserId) {
        showToast('You can only delete media that you uploaded.');
        return;
      }
      if (asset?.ownerId === cloudUserId && asset.bucketId && asset.objectPath) {
        await deleteCloudMedia(asset.id, asset.bucketId, asset.objectPath);
      }
      await storage.deleteAsset(id);
      setAssets((current) => current.filter((asset) => asset.id !== id));
      showToast('Media removed.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not remove this media file.');
    }
  }

  async function exportBackup() {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const localProfiles = profiles.filter((profile) => !profile.ownerId || profile.ownerId === cloudUserId);
      if (localProfiles.length === 0) throw new Error('Create a local player profile before exporting a backup.');
      const [localMemories, localAnswers, localAssets, localFiles, localAchievements, localEvents, activeId] = await Promise.all([
        storage.listMemories(), storage.listAnswers(), storage.listAssets(), storage.listVirtualFiles(), storage.listAchievements(), storage.listEvents(), storage.getActiveProfile()
      ]);
      const progressEntries = await Promise.all(localProfiles.map(async (profile) => {
        const progress = await storage.getWorldProgress(profile.id);
        return progress ? { profileId: profile.id, progress } : null;
      }));
      const json = await buildEncryptedBackup({
        profiles: localProfiles,
        memories: localMemories,
        answers: localAnswers,
        assets: localAssets,
        virtualFiles: localFiles,
        achievements: localAchievements,
        events: localEvents,
        worldProgress: progressEntries.filter((entry): entry is { profileId: string; progress: WorldProgress } => entry !== null),
        activeProfileId: activeId
      }, backupPassphrase);
      const file = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      link.href = url;
      link.download = 'LOVE-EXE-backup-' + stamp + '.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setBackupPassphrase('');
      showToast('Encrypted local backup exported. Store the passphrase separately; it is not saved by LOVE.EXE.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Could not export this backup.');
    } finally {
      setBackupBusy(false);
    }
  }

  async function selectBackupFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 140 * 1024 * 1024) {
      showToast('Backup files are limited to 140 MB.');
      return;
    }
    setBackupBusy(true);
    try {
      const data = await parseBackup(await file.text(), backupPassphrase);
      setBackupCandidate({ name: file.name, data });
      showToast('Backup validated. Review its contents before restoring.');
    } catch (error) {
      setBackupCandidate(null);
      showToast(error instanceof Error ? error.message : 'This backup could not be validated.');
    } finally {
      setBackupBusy(false);
    }
  }

  async function restoreBackup() {
    if (!backupCandidate || backupBusy) return;
    setBackupBusy(true);
    try {
      const data = backupCandidate.data;
      const existingEvents = await storage.listEvents();
      const incomingEventIds = new Set(data.events.map((event) => event.id));
      const mergedEvents = [...existingEvents.filter((event) => !incomingEventIds.has(event.id)), ...data.events];
      const eventCounts = new Map<string, number>();
      for (const event of mergedEvents) {
        const count = (eventCounts.get(event.profileId) ?? 0) + 1;
        eventCounts.set(event.profileId, count);
        if (count > 100) throw new Error('Restore would exceed the 100-event limit for a player.');
      }
      const incomingIds = new Set(data.profiles.map((profile) => profile.id));
      const currentLocalProfiles = profiles.filter((profile) => !profile.ownerId || profile.ownerId === cloudUserId);
      const mergedProfiles = [...new Map([...currentLocalProfiles, ...data.profiles].map((profile) => [profile.id, profile])).values()];
      if (mergedProfiles.length > 2) throw new Error('This browser can store up to two local player profiles. Remove or switch to a compatible local profile before importing.');
      const existingAssets = await storage.listAssets();
      const incomingAssetIds = new Set(data.assets.map((asset) => asset.id));
      const mergedAssets = [...existingAssets.filter((asset) => !incomingAssetIds.has(asset.id)), ...data.assets];
      const assetCounts = new Map<string, number>();
      for (const asset of mergedAssets) {
        const count = (assetCounts.get(asset.profileId) ?? 0) + 1;
        assetCounts.set(asset.profileId, count);
        if (count > 50) throw new Error('Import would exceed the 50-media-file limit for a player.');
      }
      const existingFiles = await storage.listVirtualFiles();
      const incomingFileIds = new Set(data.virtualFiles.map((file) => file.id));
      const mergedFiles = [...existingFiles.filter((file) => !incomingFileIds.has(file.id)), ...data.virtualFiles];
      for (const profile of mergedProfiles) {
        if (mergedFiles.filter((file) => file.profileId === profile.id).length > 100) throw new Error('Import would exceed the 100-file workspace limit for ' + profile.displayName + '.');
      }
      await storage.importBackup(data);
      const [restoredMemories, restoredAnswers, restoredAssets, restoredFiles, restoredAchievements] = await Promise.all([
        storage.listMemories(), storage.listAnswers(), storage.listAssets(), storage.listVirtualFiles(), storage.listAchievements()
      ]);
      setProfiles((current) => [...new Map([
        ...current.filter((profile) => profile.ownerId && profile.ownerId !== cloudUserId),
        ...mergedProfiles
      ].map((profile) => [profile.id, profile])).values()]);
      setMemories((current) => [...new Map([
        ...current.filter((memory) => !memory.profileId || !incomingIds.has(memory.profileId)),
        ...restoredMemories
      ].map((memory) => [memory.id, memory])).values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      setAnswers((current) => [...new Map([
        ...current.filter((answer) => !incomingIds.has(answer.profileId)),
        ...restoredAnswers
      ].map((answer) => [answer.id, answer])).values()]);
      setAssets(restoredAssets);
      setVirtualFiles(restoredFiles);
      setAchievementRecords(restoredAchievements);
      setEvents(mergedEvents);
      const selected = mergedProfiles.find((profile) => profile.id === data.activeProfileId) ?? mergedProfiles[0];
      if (selected) {
        await storage.setActiveProfile(selected.id);
        setActiveProfile(selected);
        setWorldProgress(await storage.getWorldProgress(selected.id) ?? DEFAULT_WORLD);
        setBooted(true);
      }
      setBackupCandidate(null);
      setBackupPassphrase('');
      showToast('Backup restored to this browser. Existing records were preserved; matching IDs were updated. Cloud sync may upload restored records when the app reconnects.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Backup restore failed.');
    } finally {
      setBackupBusy(false);
    }
  }

  async function saveMemory(event: React.FormEvent) {
    event.preventDefault();
    if (!activeProfile || !memoryTitle.trim() || !memoryBody.trim()) return;
    const memory: MemoryRecord = {
      id: makeId(),
      title: memoryTitle.trim().slice(0, 80),
      body: memoryBody.trim().slice(0, 1800),
      category: 'Journal',
      visibility: memoryVisibility,
      profileId: activeProfile.id,
      createdAt: new Date().toISOString()
    };
    await storage.saveMemory(memory);
    if (cloudUserId && activeProfile) {
      try { await syncMemory(memory, cloudUserId, activeProfile.id); }
      catch { showToast('Memory saved locally. Cloud sync is temporarily unavailable.'); }
    }
    setMemories((current) => [memory, ...current]);
    setMemoryTitle('');
    setMemoryBody('');
    showToast('Memory saved on this device.');
  }

  async function saveQuestionAnswer(event: FormEvent) {
    event.preventDefault();
    if (!activeProfile || !selectedQuestion || !answerDraft.trim() || (selectedQuestion.type === 'multi_choice' && readArrayAnswer(answerDraft).length === 0)) return;
    const answer: QuestionAnswer = {
      id: activeProfile.id + ':' + selectedQuestion.id,
      profileId: activeProfile.id,
      questionId: selectedQuestion.id,
      answer: answerDraft.trim().slice(0, 1200),
      visibility: answerVisibility,
      updatedAt: new Date().toISOString()
    };
    await storage.saveAnswer(answer);
    setAnswers((current) => [...current.filter((item) => item.id !== answer.id), answer]);
    if (cloudUserId) {
      try { await syncAnswer(answer, cloudUserId); }
      catch { showToast('Answer saved locally. Cloud sync is temporarily unavailable.'); return; }
    }
    showToast('Answer saved for ' + activeProfile.displayName + '.');
  }

  async function saveEvent(event: FormEvent) {
    event.preventDefault();
    if (!activeProfile) return;
    const title = eventTitle.trim().slice(0, 80);
    if (!title || !isValidDateOnly(eventDate)) {
      showToast('Enter an event title and a valid calendar date.');
      return;
    }
    const existing = eventEditingId ? activeEvents.find((item) => item.id === eventEditingId) : undefined;
    if (eventEditingId && !existing) {
      showToast('The event being edited is no longer available.');
      setEventEditingId(null);
      return;
    }
    if (!existing && activeEvents.length >= 100) {
      showToast('Each player can store up to 100 events.');
      return;
    }
    const now = new Date().toISOString();
    const record: PersonalEvent = existing
      ? { ...existing, title, kind: eventKind, date: eventDate, recurrence: eventRecurrence, reminderEnabled: eventReminderEnabled, updatedAt: now }
      : { id: makeId(), profileId: activeProfile.id, title, kind: eventKind, date: eventDate, recurrence: eventRecurrence, reminderEnabled: eventReminderEnabled, createdAt: now, updatedAt: now };
    try {
      await storage.saveEvent(record);
      setEvents((current) => existing
        ? current.map((item) => item.id === record.id ? record : item)
        : [record, ...current]);
      setEventEditingId(null);
      setEventTitle('');
      setEventDate(dateKey(new Date()));
      setEventKind('custom');
      setEventRecurrence('yearly');
      setEventReminderEnabled(true);
      showToast(existing ? 'Event updated privately on this device.' : 'Event saved privately on this device.');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Could not save this event.'); }
  }

  function editEvent(event: PersonalEvent) {
    setEventEditingId(event.id);
    setEventTitle(event.title);
    setEventDate(event.date);
    setEventKind(event.kind);
    setEventRecurrence(event.recurrence);
    setEventReminderEnabled(event.reminderEnabled);
    document.getElementById('event-title')?.focus();
  }

  function cancelEventEdit() {
    setEventEditingId(null);
    setEventTitle('');
    setEventDate(dateKey(new Date()));
    setEventKind('custom');
    setEventRecurrence('yearly');
    setEventReminderEnabled(true);
  }

  async function toggleEventReminder(event: PersonalEvent) {
    const updated = { ...event, reminderEnabled: !event.reminderEnabled, updatedAt: new Date().toISOString() };
    try {
      await storage.saveEvent(updated);
      setEvents((current) => current.map((item) => item.id === event.id ? updated : item));
    } catch (error) { showToast(error instanceof Error ? error.message : 'Could not update this reminder.'); }
  }

  async function removeEvent(id: string) {
    try {
      await storage.deleteEvent(id);
      setEvents((current) => current.filter((event) => event.id !== id));
      if (eventEditingId === id) cancelEventEdit();
      showToast('Event removed from this device.');
    } catch (error) { showToast(error instanceof Error ? error.message : 'Could not remove this event.'); }
  }

  async function removeMemory(id: string) {
    await storage.deleteMemory(id);
    if (cloudUserId) {
      try { await removeCloudMemory(id); }
      catch { showToast('Deleted locally. Cloud copy could not be removed yet.'); }
    }
    setMemories((current) => current.filter((item) => item.id !== id));
    showToast('Memory deleted from this device.');
  }

  function runCommand(event: React.FormEvent) {
    event.preventDefault();
    const command = terminalInput.trim().toLowerCase();
    if (!command) return;
    const responses: Record<string, string[]> = {
      help: ['help — show commands', 'system status — inspect LOVE.EXE app status', 'profile list — list local profiles', 'memory list — list local memory titles', 'question today — show today’s prompt', 'clear — clear terminal output'],
      'system status': ['PLATFORM: 0.1.0', 'IDENTITY: LOCAL GUEST', 'STORAGE: INDEXEDDB', 'CLOUD SYNC: ' + cloudStatus.toUpperCase() + '', 'DEVICE INSPECTION: DISABLED'],
      'profile list': profiles.map((profile, index) => (index + 1) + '. ' + profile.displayName + ' [' + profile.id.slice(0, 8) + ']'),
      'memory list': activeMemories.length ? activeMemories.map((memory, index) => (index + 1) + '. ' + memory.title) : ['No memories for the active profile.'],
      'question today': [dailyQuestion],
      clear: []
    };
    const output = responses[command] ?? ['Command not found: ' + command, 'Type help for the supported command list.'];
    setTerminalLines((current) => command === 'clear' ? ['Terminal cleared.'] : [...current, '> ' + command, ...output]);
    setTerminalInput('');
  }

  if (loading) return <main className="loading-screen"><span className="pulse-mark">LOVE.EXE</span><p>INITIALIZING LOCAL CORE...</p></main>;

  if (!booted && !activeProfile) {
    return (
      <main className="boot-screen">
        <div className="boot-grid" />
        <section className="boot-card">
          <div className="eyebrow">PERSONAL DIGITAL WORLD / BUILD 001</div>
          <div className="boot-logo">LOVE<span>.</span>EXE</div>
          <p className="boot-copy">A small universe, built from memories, curiosity and code.</p>
          <div className="boot-status"><span className="status-dot" /> LOCAL CORE READY <span>NO ACCOUNT REQUIRED</span></div>
          <form onSubmit={createProfile} className="profile-form">
            <label htmlFor="profile-name">CREATE YOUR PLAYER PROFILE</label>
            <input id="profile-name" value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={32} placeholder="Choose a display name" autoComplete="off" required />
            <button className="primary-button" type="submit">INITIALIZE PLAYER <span>↗</span></button>
          </form>
          <p className="privacy-note">Your profile is stored in this browser. Export/recovery and cloud pairing will be added in later phases. Do not enter passwords or sensitive information.</p>
        </section>
      </main>
    );
  }

  if (!booted && activeProfile) {
    return (
      <main className="boot-screen">
        <div className="boot-grid" />
        <section className="boot-card">
          <div className="eyebrow">IDENTITY SELECTOR / LOCAL GUESTS</div>
          <div className="boot-logo">LOVE<span>.</span>EXE</div>
          <p className="boot-copy">Select a local player or create the second profile.</p>
          <div className="profile-list">
            {profiles.map((profile) => <button key={profile.id} className={'profile-option ' + (profile.id === activeProfile.id ? 'selected' : '')} onClick={() => { void switchProfile(profile).then(() => setBooted(true)); }}><span>{profile.avatar}</span><strong>{profile.displayName}</strong><small>{profile.id.slice(0, 8)}</small></button>)}
          </div>
          {profiles.length < 2 && <form onSubmit={createProfile} className="profile-form"><label htmlFor="profile-name">ADD SECOND PLAYER</label><input id="profile-name" value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={32} placeholder="Second display name" autoComplete="off" required /><button className="primary-button" type="submit">CREATE PROFILE <span>↗</span></button></form>}
          <button className="text-button" onClick={() => setBooted(true)}>CONTINUE AS {activeProfile.displayName.toUpperCase()}</button>
          <p className="privacy-note">Profiles on this device are local. A profile name is a display label, not an account credential.</p>
        </section>
      </main>
    );
  }

  const activeLabel = activeApp === 'overview' ? 'System Overview' : APP_ITEMS.find((item) => item.id === activeApp)?.label ?? 'Application';

  return (
    <main className="platform-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar">
        <div className="brand"><span className="brand-mark">L</span><strong>LOVE.EXE</strong><span className="divider">/</span><span className="muted">DIGITAL WORLD</span></div>
        <div className="top-status"><span className="status-dot" /> LOCAL CORE ONLINE <span className="separator">·</span> CLOUD {cloudStatus.toUpperCase()}</div>
        <div className="top-user"><span>{activeProfile?.avatar}</span>{activeProfile?.displayName}<button title="Switch player" onClick={() => setBooted(false)}>⇄</button></div>
      </header>

      <aside className="sidebar">
        <div className="sidebar-label">WORKSPACE</div>
        <nav>
          {APP_ITEMS.map((item) => <button key={item.id} className={'nav-item ' + (activeApp === item.id ? 'active' : '')} onClick={() => setActiveApp(item.id)}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{activeApp === item.id && <i />}</button>)}
        </nav>
        <div className="sidebar-bottom"><div className="storage-indicator"><span className="status-dot" /> LOCAL SAVE ACTIVE</div><small>PLATFORM PREVIEW 0.1.0</small></div>
      </aside>

      <section className="content-area">
        <div className="page-heading"><div><div className="eyebrow">LOVE.EXE / {activeApp.toUpperCase()}</div><h1>{activeLabel}</h1><p>{APP_ITEMS.find((item) => item.id === activeApp)?.hint ?? 'Your private digital workspace.'}</p></div><div className="date-chip">{new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date())}</div></div>

        {activeApp === 'overview' && <section className="overview-grid">
          <article className="hero-panel"><div className="hero-kicker">SYSTEM MESSAGE / 001</div><div className="hero-title">A world that<br /><em>belongs to its players.</em></div><p>Start with a memory, discover a question, or explore the tools. The world saves locally on this device.</p><div className="hero-footer"><span>LOCAL-FIRST ARCHITECTURE</span><span>BUILD 0.1.0</span></div><div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" /></article>
          <article className="stat-panel"><div className="panel-heading">LOCAL SYSTEM STATUS <span>LIVE</span></div><div className="stat-row"><span>PLAYER PROFILES</span><strong>{profiles.length} / 2</strong></div><div className="stat-row"><span>MEMORY RECORDS</span><strong>{activeMemories.length}</strong></div><div className="stat-row"><span>CLOUD SYNC</span><strong className={cloudStatus === 'connected' ? '' : 'warning'}>{cloudStatus.toUpperCase()}</strong></div><div className="stat-row"><span>IDENTITY MODE</span><strong>GUEST</strong></div></article>
          <article className="question-panel"><div className="panel-heading">DAILY TRANSMISSION <span>Q / {new Date().getDate()}</span></div><p>{dailyQuestion}</p><button onClick={() => setActiveApp('questions')}>OPEN QUESTION BANK ↗</button></article>
          <article className="quick-panel"><div className="panel-heading">QUICK ACCESS</div><div className="quick-actions"><button onClick={() => setActiveApp('memories')}>＋ NEW MEMORY</button><button onClick={() => setActiveApp('games')}>⌘ OPEN ARCADE</button><button onClick={() => setActiveApp('terminal')}> &gt;_ TERMINAL</button></div></article>
        </section>}

        {activeApp === 'events' && <section className="events-page">
          <div className="gallery-toolbar"><div><div className="eyebrow">PERSONAL CALENDAR / {activeEvents.length} SAVED DATES</div><h2>Dates worth remembering.</h2><p>Create birthdays, anniversaries and personal milestones. Reminders are private and appear inside LOVE.EXE when this app is open on the due date.</p></div><div className="achievement-counter"><strong>{scheduledEvents.filter((item) => item.next?.daysUntil === 0).length}</strong><span>UPCOMING TODAY</span></div></div>
          <form className="editor-panel event-editor" onSubmit={saveEvent}><div className="panel-heading">{eventEditingId ? 'EDIT EVENT' : 'NEW EVENT'} <span>LOCAL & PRIVATE</span></div><label htmlFor="event-title">EVENT TITLE</label><input id="event-title" value={eventTitle} onChange={(event) => setEventTitle(event.target.value)} maxLength={80} placeholder="A date to remember" required /><div className="event-form-grid"><label htmlFor="event-kind">EVENT TYPE<select id="event-kind" value={eventKind} onChange={(event) => setEventKind(event.target.value as PersonalEvent['kind'])}><option value="birthday">Birthday</option><option value="anniversary">Anniversary</option><option value="milestone">Milestone</option><option value="custom">Custom</option></select></label><label htmlFor="event-date">DATE<input id="event-date" type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} required /></label><label htmlFor="event-recurrence">REPEAT<select id="event-recurrence" value={eventRecurrence} onChange={(event) => setEventRecurrence(event.target.value as PersonalEvent['recurrence'])}><option value="yearly">Every year</option><option value="once">One time only</option></select></label></div><label className="event-reminder-toggle"><input type="checkbox" checked={eventReminderEnabled} onChange={(event) => setEventReminderEnabled(event.target.checked)} /> Enable in-app reminder on the event date</label><div className="event-form-actions"><button className="primary-button" type="submit">{eventEditingId ? 'UPDATE EVENT ↗' : 'SAVE EVENT ↗'}</button>{eventEditingId && <button className="secondary-button" type="button" onClick={cancelEventEdit}>CANCEL EDIT</button>}</div><p className="privacy-note">Events are stored only in this browser and are included in encrypted backups. They are not synced to the paired account. In-app reminders do not run while LOVE.EXE is closed.</p></form>
          <div className="events-list"><div className="panel-heading">EVENT SCHEDULE <span>{activeEvents.length} RECORDS</span></div>{scheduledEvents.length === 0 ? <div className="empty-state"><span>◷</span><strong>NO EVENTS SAVED</strong><p>Add an important date to begin your personal calendar.</p></div> : scheduledEvents.map(({ event, next }) => <article className="event-card" key={event.id}><div className="event-card-main"><div className="event-card-meta"><span>{event.kind.toUpperCase()}</span><span>{event.recurrence === 'yearly' ? 'REPEATS YEARLY' : 'ONE TIME'}</span></div><h3>{event.title}</h3><p>{new Date(event.date + 'T00:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}</p></div><div className="event-countdown">{next ? <><strong>{next.daysUntil === 0 ? 'TODAY' : next.daysUntil + ' DAYS'}</strong><span>NEXT: {next.date}</span></> : <><strong>COMPLETED</strong><span>PAST ONE-TIME DATE</span></>}</div><div className="event-card-actions"><button className="secondary-button" aria-label={'EDIT ' + event.title} onClick={() => editEvent(event)}>EDIT</button><button className="secondary-button" onClick={() => void toggleEventReminder(event)}>{event.reminderEnabled ? 'REMINDER ON' : 'REMINDER OFF'}</button><button className="danger-button" onClick={() => void removeEvent(event.id)}>DELETE</button></div></article>)}</div>
        </section>}

        {activeApp === 'memories' && <section className="memory-layout">
          <form className="editor-panel" onSubmit={saveMemory}><div className="panel-heading">NEW MEMORY <span>LOCAL WRITE</span></div><label htmlFor="memory-title">TITLE</label><input id="memory-title" value={memoryTitle} onChange={(event) => setMemoryTitle(event.target.value)} maxLength={80} placeholder="A moment worth saving" required /><label htmlFor="memory-body">STORY</label><textarea id="memory-body" value={memoryBody} onChange={(event) => setMemoryBody(event.target.value)} maxLength={1800} rows={6} placeholder="Write a memory. You decide what stays private." required /><label htmlFor="memory-visibility">VISIBILITY</label><select id="memory-visibility" value={memoryVisibility} onChange={(event) => setMemoryVisibility(event.target.value as 'private' | 'shared')}><option value="private">Private — visible only to your account</option><option value="shared">Shared — visible to your paired account</option></select><button className="primary-button" type="submit">SAVE MEMORY ↗</button><p className="privacy-note">Only a paired account can read a shared memory. Private memories remain hidden; edits and deletes stay with the owner.</p></form>
          <div className="memory-feed"><div className="panel-heading">ARCHIVE INDEX <span>{activeMemories.length} RECORDS</span></div>{activeMemories.length === 0 ? <div className="empty-state"><span>▧</span><strong>NO MEMORIES INDEXED</strong><p>Create the first record using the panel.</p></div> : activeMemories.map((memory) => <article className="memory-card" key={memory.id}><div className="memory-meta"><span>{memory.category.toUpperCase()}</span><span>{new Date(memory.createdAt).toLocaleDateString()}</span></div><h3>{memory.title}</h3><p>{memory.body}</p><div className="memory-actions"><span>{memory.visibility.toUpperCase()}</span><button onClick={() => void removeMemory(memory.id)}>DELETE</button></div></article>)}</div>{sharedMemories.length > 0 && <div className="shared-memory-feed"><div className="panel-heading">SHARED FROM PAIRED PLAYER <span>{sharedMemories.length} RECORDS</span></div>{sharedMemories.map((memory) => <article className="memory-card shared-memory-card" key={memory.id}><div className="memory-meta"><span>{profiles.find((profile) => profile.id === memory.profileId)?.displayName.toUpperCase() ?? 'PAIRED PLAYER'}</span><span>{new Date(memory.createdAt).toLocaleDateString()}</span></div><h3>{memory.title}</h3><p>{memory.body}</p><div className="memory-actions"><span>READ ONLY</span></div></article>)}</div>}
        </section>}

        {activeApp === 'gallery' && <section className="gallery-page">
          <div className="gallery-toolbar"><div><div className="eyebrow">MEDIA VAULT / {galleryAssets.length} VISIBLE ITEMS</div><h2>Moments in frames.</h2><p>New files are stored locally and, when connected, synced privately to your cloud account. Use SHARE WITH PARTNER to grant access to the other member of your active pair.</p></div><label className="primary-button upload-media-button">＋ ADD MEDIA<input type="file" accept="image/*,audio/*" multiple onChange={addMedia} /></label></div>
          <div className="gallery-grid">{galleryAssets.length === 0 ? <div className="empty-state gallery-empty"><span>▣</span><strong>NO MEDIA ARCHIVED</strong><p>Add photos or audio recordings to begin your media library.</p></div> : galleryAssets.map((asset) => {
            const mine = !asset.ownerId || asset.ownerId === cloudUserId;
            const synced = Boolean(asset.objectPath && asset.ownerId === cloudUserId);
            const pairedProfile = profiles.find((profile) => profile.ownerId === asset.ownerId);
            return <article className="gallery-card" key={asset.id}><div className="gallery-preview"><AssetPreview asset={asset} /></div><div className="gallery-card-meta"><strong title={asset.name}>{asset.name}</strong><span>{asset.mimeType.startsWith('image/') ? 'IMAGE' : 'AUDIO'} · {(asset.size / 1024 / 1024).toFixed(2)} MB</span><small>{new Date(asset.createdAt).toLocaleString()}</small>{!mine && <small>SHARED BY {pairedProfile?.displayName ?? 'PAIRED PLAYER'}</small>}{mine && !synced && cloudUserId && asset.size <= 6 * 1024 * 1024 && <button onClick={() => void syncExistingMedia(asset)}>SYNC TO CLOUD</button>}{mine && synced && <button onClick={() => void toggleMediaVisibility(asset)}>{asset.visibility === 'shared' ? 'MAKE PRIVATE' : 'SHARE WITH PARTNER'}</button>}{mine && <button onClick={() => void deleteMedia(asset.id)}>DELETE</button>}</div></article>;
          })}</div>
          <p className="privacy-note">Limits: 50 files per player, 15 MB per file in local storage. Cloud upload uses standard uploads up to 6 MB per file. Larger files remain local. The cloud bucket is private; the paired account can download only files explicitly marked shared.</p>
        </section>}
{activeApp === 'network' && <section className="network-page"><div className="gallery-toolbar"><div><div className="eyebrow">NETWORK MONITOR / SYNTHETIC TELEMETRY</div><h2>Traffic observatory.</h2><p>Illustrative application events only. This page does not inspect your device network, scan external hosts or capture real packets.</p></div><div className="achievement-counter"><strong>{syntheticNetworkEvents.length}</strong><span>SAMPLE EVENTS</span></div></div><div className="network-toolbar"><div className="panel-heading">EVENT STREAM <span>SIMULATED DATA</span></div><select value={networkFilter} onChange={(event) => setNetworkFilter(event.target.value as 'all' | 'info' | 'warning')}><option value="all">ALL EVENTS</option><option value="info">INFO</option><option value="warning">WARNINGS</option></select></div><div className="network-event-list">{visibleNetworkEvents.map((event) => <article className="network-event" key={event.id}><div className={'network-severity ' + event.severity}>{event.severity === 'warning' ? '!' : '·'}</div><div className="network-event-main"><div><strong>{event.source}</strong><span>→</span><strong>{event.destination}</strong></div><p>{event.event}</p><small>{event.id} · {event.status}</small></div><time>{event.time}</time></article>)}</div><p className="privacy-note">The events above are fixed training examples. They are not a live feed from Supabase or the local network.</p></section>}
        {activeApp === 'chat' && <section className="chat-page"><div className="gallery-toolbar"><div><div className="eyebrow">PRIVATE CHANNEL / TWO ACCOUNTS</div><h2>Between two signals.</h2><p>Private text and voice messages are visible only to the two members of your active pair. Voice recordings use the private media bucket and are shared only with this pair.</p></div><div className="achievement-counter"><strong>{coupleMessages.length}</strong><span>LOADED MESSAGES</span></div></div>{pairStatus?.status !== 'active' ? <div className="empty-state"><span>✉</span><strong>PAIRING REQUIRED</strong><p>Connect a second player in System Settings before opening a private message channel.</p><button className="secondary-button" onClick={() => setActiveApp('settings')}>OPEN PLAYER PAIRING</button></div> : <><div className="chat-thread">{coupleMessages.length === 0 ? <div className="empty-state"><span>⌁</span><strong>CHANNEL READY</strong><p>Send the first message to start this private conversation.</p></div> : coupleMessages.map((message) => <article key={message.id} className={'chat-message ' + (message.senderId === cloudUserId ? 'mine' : 'theirs')}><div className="chat-message-meta"><span>{message.senderId === cloudUserId ? 'YOU' : 'PAIRED PLAYER'}</span><time>{new Date(message.createdAt).toLocaleString()}</time></div>{parseVoiceMessageMarker(message.content) ? <div className="chat-voice"><span>VOICE MESSAGE / PRIVATE MEDIA</span>{assets.find((asset) => asset.id === parseVoiceMessageMarker(message.content)) ? <AssetPreview asset={assets.find((asset) => asset.id === parseVoiceMessageMarker(message.content))!} /> : <small>Loading voice attachment…</small>}</div> : <p>{message.content}</p>}{message.senderId === cloudUserId && <button onClick={() => void removeMessage(message.id)}>DELETE</button>}</article>)}</div><form className="chat-composer" onSubmit={sendMessage}><div className="voice-tools">{voiceRecording ? <button type="button" className="secondary-button" onClick={stopVoiceRecording}>STOP & SEND VOICE</button> : <button type="button" className="secondary-button" disabled={voiceBusy || messageBusy} onClick={() => void startVoiceRecording()}>{voiceBusy ? 'UPLOADING VOICE…' : 'RECORD VOICE MESSAGE'}</button>}<small>{voiceRecording ? 'RECORDING · MAX 90 SEC' : voiceBusy ? 'SAVING + SYNCING…' : 'MICROPHONE PERMISSION REQUIRED'}</small></div><textarea value={messageDraft} onChange={(event) => setMessageDraft(event.target.value.slice(0,2000))} rows={3} maxLength={2000} placeholder="Write a private message…" /><div><small>{messageDraft.length}/2000 · PRIVATE TEXT</small><button className="primary-button" type="submit" disabled={messageBusy || !messageDraft.trim()}>{messageBusy ? 'SENDING…' : 'SEND MESSAGE ↗'}</button></div></form></>}</section>}
        {activeApp === 'security' && <section className="security-page"><div className="gallery-toolbar"><div><div className="eyebrow">SECURITY CENTER / PLATFORM POSTURE</div><h2>Privacy by design.</h2><p>Review the safeguards and current boundaries of this application.</p></div></div><div className="security-grid"><article className="security-card"><span>01 / IDENTITY</span><h3>{cloudStatus === 'connected' ? 'Anonymous session connected' : 'Local-only session'}</h3><p>No email or password is required. Clearing browser storage can still remove the anonymous identity.</p></article><article className="security-card"><span>02 / DATABASE</span><h3>Row Level Security enabled</h3><p>Owner-only writes and paired shared-read policies are applied to cloud records.</p></article><article className="security-card"><span>03 / PAIRING</span><h3>{pairStatus?.status === 'active' ? 'Two accounts paired' : pairStatus?.status === 'pending' ? 'Invite pending' : 'Not paired'}</h3><p>Invite tokens are one-time and stored as hashes. Pairing does not expose private records.</p></article><article className="security-card"><span>04 / MEDIA</span><h3>Private cloud media</h3><p>Media is saved locally first. Files up to 6 MB can sync to a private bucket; only items explicitly marked shared are visible to the paired account.</p></article><article className="security-card"><span>05 / EXECUTION</span><h3>Code execution disabled</h3><p>Code Studio edits text files only. The app does not run arbitrary user code.</p></article><article className="security-card"><span>06 / NETWORK</span><h3>No external scanning</h3><p>Network Monitor uses synthetic events. No real third-party network inspection is performed.</p></article></div><article className="editor-panel"><div className="panel-heading">SAFE DATA PRACTICES</div><ul className="security-checklist"><li>Use private visibility unless you intentionally want a paired player to read a record.</li><li>Do not store passwords, API keys, account credentials or sensitive personal details.</li><li>Keep one-time invite codes private and share them only with the intended player.</li><li>Export and local restore are available. Anonymous account recovery and identity transfer are not yet implemented; keep a backup and do not clear browser storage if you need to retain this session.</li></ul><button className="secondary-button" onClick={() => setActiveApp('settings')}>OPEN ACCOUNT SETTINGS ↗</button></article></section>}
        {activeApp === 'calculator' && <section className="utility-page"><div className="gallery-toolbar"><div><div className="eyebrow">MATH TOOL / LOCAL</div><h2>Calculator.</h2><p>Basic arithmetic with input validation. No dynamic code evaluation.</p></div></div><article className="calculator-panel"><div className="calculator-display"><span>RESULT</span><strong>{calcResult}</strong></div><div className="calculator-inputs"><label>VALUE A<input type="number" value={calcLeft} onChange={(event) => setCalcLeft(event.target.value)} /></label><label>OPERATOR<select value={calcOperator} onChange={(event) => setCalcOperator(event.target.value)}><option value="+">Addition (+)</option><option value="-">Subtraction (−)</option><option value="*">Multiplication (×)</option><option value="/">Division (÷)</option></select></label><label>VALUE B<input type="number" value={calcRight} onChange={(event) => setCalcRight(event.target.value)} /></label></div><button className="primary-button" onClick={calculateResult}>CALCULATE ↗</button></article></section>}
        {activeApp === 'system' && <section className="utility-page"><div className="gallery-toolbar"><div><div className="eyebrow">SYSTEM MONITOR / SIMULATED TELEMETRY</div><h2>Workspace activity.</h2><p>These are application activity indicators derived from saved record counts, not measurements of your device CPU, RAM or battery.</p></div><div className="achievement-counter"><strong>{activityTotal}</strong><span>LOCAL RECORDS</span></div></div><div className="system-metrics">{simulatedMetrics.map((metric) => <article className="metric-card" key={metric.label}><div><span>{metric.label}</span><strong>{metric.value}%</strong></div><div className="metric-track"><i style={{ width: metric.value + '%' }} /></div><small>SIMULATED INDEX LOAD</small></article>)}</div><article className="editor-panel"><div className="panel-heading">STORAGE INVENTORY <span>LOCAL ONLY</span></div><div className="stat-row"><span>PROFILES</span><strong>{localProfiles.length}</strong></div><div className="stat-row"><span>MEMORIES</span><strong>{activeMemories.length}</strong></div><div className="stat-row"><span>ANSWERS</span><strong>{activeAnswers.length}</strong></div><div className="stat-row"><span>MEDIA FILES</span><strong>{activeAssets.length}</strong></div><div className="stat-row"><span>VIRTUAL FILES</span><strong>{activeVirtualFiles.length}</strong></div></article></section>}
        {activeApp === 'database' && <section className="database-page"><div className="gallery-toolbar"><div><div className="eyebrow">DATABASE EXPLORER / READ ONLY</div><h2>Local data index.</h2><p>Inspect records belonging to the active local profile. This view cannot execute SQL or modify database tables.</p></div></div><div className="database-layout"><aside className="file-list"><div className="panel-heading">LOCAL STORES</div>{databaseTables.map((table) => <button key={table.id} className={'virtual-file-row ' + (databaseTable === table.id ? 'selected' : '')} onClick={() => setDatabaseTable(table.id)}><span>▦</span><strong>{table.label}</strong><small>{table.rows.length} ROWS</small></button>)}</aside><article className="editor-panel database-view"><div className="panel-heading">{selectedDatabaseTable.label.toUpperCase()} <span>{selectedDatabaseTable.rows.length} ROWS</span></div><pre>{JSON.stringify(selectedDatabaseTable.rows, null, 2)}</pre></article></div></section>}
        {activeApp === 'world' && <section className="pixel-world-page"><div className="gallery-toolbar"><div><div className="eyebrow">{pairStatus?.status === 'active' ? 'CO-OP WORLD / REALTIME SYNC' : 'MEMORY WORLD / LOCAL MODE'} · ZONE 01</div><h2>The Signal Garden.</h2><p>{pairStatus?.status === 'active' ? 'Explore together. Fragment discoveries and player positions synchronize between both paired accounts.' : 'Explore locally. Connect a paired account to share discoveries and live player positions.'}</p></div><div className="world-counter"><strong>{worldFragments.length} / {WORLD_ITEMS.length}</strong><span>SHARED FRAGMENTS</span><small>{pairStatus?.status === 'active' ? worldSyncStatus.toUpperCase() : 'LOCAL SAVE'}</small></div></div><div className="world-layout"><div className="world-scene"><div className="world-map" style={{ gridTemplateColumns: 'repeat(' + WORLD_WIDTH + ', minmax(0, 1fr))' }}>{Array.from({ length: WORLD_HEIGHT }, (_, y) => Array.from({ length: WORLD_WIDTH }, (_, x) => { const key = x + ',' + y; const blocked = WORLD_BLOCKS.has(key); const item = WORLD_ITEMS.find((entry) => entry.x === x && entry.y === y && !worldFragments.includes(entry.id)); const isPlayer = worldProgress.x === x && worldProgress.y === y; const isPartner = partnerWorldPosition?.x === x && partnerWorldPosition?.y === y; const isNpc = x === 2 && y === 5; const isBeacon = x === 6 && y === 3; return <div key={key} className={'world-tile ' + (blocked ? 'blocked' : '') + (isPlayer ? ' player-tile' : '') + (isPartner ? ' partner-tile' : '') + (isBeacon ? ' beacon-tile' : '')}>{isPlayer ? <span>🧑‍🚀</span> : isPartner ? <span>🌙</span> : item ? <span className="world-item">{item.glyph}</span> : isNpc ? <span className="world-npc">✿</span> : isBeacon ? <span className="world-beacon">◎</span> : blocked ? <span className="world-rock">▧</span> : null}</div>; }))}</div><div className="world-legend"><span>🧑‍🚀 YOU</span><span>🌙 PARTNER</span><span>✿ NOVA</span><span>◆ FRAGMENT</span><span>◎ BEACON</span></div>{pairStatus?.status === 'active' && <div className="world-presence"><span className={partnerWorldPosition ? 'presence-dot online' : 'presence-dot'} />{partnerWorldPosition ? 'PARTNER POSITION SYNCED' : 'WAITING FOR PARTNER IN THE WORLD'}</div>}</div><aside className="world-side-panel"><div className="panel-heading">MISSION STATUS <span>{worldProgress.questComplete ? 'COMPLETE' : worldFragments.length === WORLD_ITEMS.length ? 'RETURN TO BEACON' : pairStatus?.status === 'active' ? 'CO-OP ACTIVE' : 'LOCAL'}</span></div><h3>Restore the Signal Garden</h3><p>Collect the three lost fragments together, then return to the central beacon.</p><div className="panel-heading">FRAGMENT INVENTORY <span>{worldFragments.length} / {WORLD_ITEMS.length} RECOVERED</span></div><div className="world-quest-list">{WORLD_ITEMS.map((item) => <div key={item.id} className={worldFragments.includes(item.id) ? 'collected' : ''}><span>{worldFragments.includes(item.id) ? '✓' : '◇'}</span>{item.label}</div>)}</div><div className="world-dialogue"><span>NOVA / SYSTEM MESSAGE</span><p>{worldMessage}</p></div><div className="world-checkpoint"><div><span>LOCAL CHECKPOINT</span><strong>{worldProgress.checkpoint ? worldProgress.checkpoint.x + ', ' + worldProgress.checkpoint.y : DEFAULT_WORLD.x + ', ' + DEFAULT_WORLD.y}</strong></div><div><button type="button" onClick={setWorldCheckpointHere}>SET CHECKPOINT</button><button type="button" onClick={returnToWorldCheckpointHere}>RETURN TO CHECKPOINT</button></div></div><div className="world-controls"><button onClick={() => moveWorld(0,-1)}>▲</button><div><button onClick={() => moveWorld(-1,0)}>◀</button><button onClick={() => moveWorld(0,1)}>▼</button><button onClick={() => moveWorld(1,0)}>▶</button></div><button className="interact-button" onClick={interactWorld}>INTERACT / E</button></div><small>Keyboard: WASD / arrows to move · E to interact</small></aside></div></section>}
        {activeApp === 'code' && <section className="code-studio-page"><div className="gallery-toolbar"><div><div className="eyebrow">CODE STUDIO / LOCAL EDITOR</div><h2>Build something.</h2><p>Edit JavaScript, TypeScript, Python, HTML, CSS and JSON text files in your virtual workspace. This editor does not execute code or access your device.</p></div><button className="primary-button" onClick={() => void createCodeFile()}>＋ NEW JS FILE</button></div><div className="code-studio-layout"><aside className="file-list"><div className="panel-heading">SOURCE FILES</div>{activeVirtualFiles.filter((file) => /\.(js|ts|py|html|css|json|md)$/i.test(file.name)).map((file) => <button className={'virtual-file-row ' + (selectedFileId === file.id ? 'selected' : '')} key={file.id} onClick={() => { setSelectedFileId(file.id); setFileNameDraft(file.name); setFileContentDraft(file.content); }}><span>{file.name.split('.').pop()?.toUpperCase()}</span><strong>{file.name}</strong><small>{new Date(file.updatedAt).toLocaleDateString()}</small></button>)}</aside><article className="editor-panel code-editor-panel"><div className="panel-heading">SOURCE EDITOR <span>NO EXECUTION</span></div>{selectedFileId && activeVirtualFiles.some((file) => file.id === selectedFileId) ? <><label htmlFor="code-file-name">FILE NAME</label><input id="code-file-name" value={fileNameDraft} onChange={(event) => setFileNameDraft(event.target.value)} maxLength={80} /><div className="code-editor-shell"><div className="line-numbers">{fileContentDraft.split('\n').map((_, index) => <span key={index}>{index + 1}</span>)}</div><textarea className="virtual-code-editor" value={fileContentDraft} onChange={(event) => setFileContentDraft(event.target.value)} rows={22} maxLength={50000} spellCheck={false} /></div><div className="virtual-file-actions"><button className="primary-button" onClick={() => void saveVirtualFile()}>SAVE SOURCE</button><button className="secondary-button" onClick={() => setActiveApp('files')}>OPEN FILE MANAGER</button></div></> : <div className="empty-state"><span>⌘</span><strong>NO SOURCE FILE SELECTED</strong><p>Create a JavaScript file or open a source file from the list.</p></div>}</article></div><p className="privacy-note">The editor stores text only. A sandboxed code execution engine is not enabled in this release; do not paste secrets, access tokens or private credentials into source files.</p></section>}
        {activeApp === 'files' && <section className="file-manager-page"><div className="gallery-toolbar"><div><div className="eyebrow">VIRTUAL FILESYSTEM / {activeVirtualFiles.length} FILES</div><h2>Your workspace.</h2><p>These files exist only inside LOVE.EXE. The app cannot browse, read or modify files on your device.</p></div><button className="primary-button" onClick={() => void createVirtualFile()}>＋ NEW FILE</button></div><div className="file-manager-layout"><aside className="file-list"><div className="panel-heading">WORKSPACE FILES <span>{activeVirtualFiles.length}/100</span></div>{activeVirtualFiles.length === 0 ? <p className="privacy-note">No files yet. Create a TXT or JSON document.</p> : activeVirtualFiles.map((file) => <button className={'virtual-file-row ' + (selectedFileId === file.id ? 'selected' : '')} key={file.id} onClick={() => { setSelectedFileId(file.id); setFileNameDraft(file.name); setFileContentDraft(file.content); }}><span>{file.name.toLowerCase().endsWith('.json') ? '{ }' : 'TXT'}</span><strong>{file.name}</strong><small>{new Date(file.updatedAt).toLocaleDateString()}</small></button>)}</aside><article className="editor-panel virtual-file-editor"><div className="panel-heading">DOCUMENT EDITOR <span>LOCAL ONLY</span></div>{selectedFileId && activeVirtualFiles.some((file) => file.id === selectedFileId) ? <><label htmlFor="virtual-file-name">FILE NAME</label><input id="virtual-file-name" value={fileNameDraft} onChange={(event) => setFileNameDraft(event.target.value)} maxLength={80} /><label htmlFor="virtual-file-content">CONTENT</label><textarea id="virtual-file-content" className="virtual-code-editor" value={fileContentDraft} onChange={(event) => setFileContentDraft(event.target.value)} rows={18} maxLength={50000} spellCheck={false} /><div className="virtual-file-actions"><button className="primary-button" onClick={() => void saveVirtualFile()}>SAVE FILE</button><button className="secondary-button" onClick={() => void deleteVirtualFile(selectedFileId)}>DELETE</button></div></> : <div className="empty-state"><span>▤</span><strong>SELECT A DOCUMENT</strong><p>Choose a file from the workspace or create a new one.</p></div>}</article></div><p className="privacy-note">Supported: plain text and JSON editing. Limits: 100 files per player, 50 KB per file. This is a sandboxed virtual filesystem, not access to your computer's storage.</p></section>}
        {activeApp === 'music' && <section className="music-page"><div className="gallery-toolbar"><div><div className="eyebrow">AUDIO DECK / LOCAL LIBRARY</div><h2>Sound archive.</h2><p>Play audio files you added to Media Gallery. Playback stays on this device; no external tracks are bundled.</p></div><button className="secondary-button" onClick={() => setActiveApp('gallery')}>＋ ADD AUDIO</button></div><div className="music-library">{activeAssets.filter((asset) => asset.mimeType.startsWith('audio/')).length === 0 ? <div className="empty-state"><span>♫</span><strong>NO AUDIO TRACKS</strong><p>Add an audio file in Media Gallery to play it here.</p></div> : activeAssets.filter((asset) => asset.mimeType.startsWith('audio/')).map((asset, index) => <article className="music-track" key={asset.id}><div className="music-track-icon">♫</div><div className="music-track-info"><strong>{asset.name}</strong><span>LOCAL TRACK / {String(index + 1).padStart(2,'0')} · {(asset.size / 1024 / 1024).toFixed(2)} MB</span><AssetPreview asset={asset} /></div></article>)}</div><p className="privacy-note">Audio files are stored locally in IndexedDB and may be removed by clearing browser storage. Only use audio files you have permission to store and play.</p></section>}
        {activeApp === 'timeline' && <section className="timeline-page"><div className="gallery-toolbar"><div><div className="eyebrow">MEMORY CHRONOLOGY / {timelineItems.length} EVENTS</div><h2>Your moments, in order.</h2><p>Written memories and locally archived media are arranged from newest to oldest.</p></div><button className="secondary-button" onClick={() => setActiveApp('memories')}>＋ WRITE MEMORY</button></div>{timelineItems.length === 0 ? <div className="empty-state"><span>◷</span><strong>NO EVENTS YET</strong><p>Save a memory or add media to start your timeline.</p></div> : <div className="timeline-track">{timelineItems.map((item) => <article className="timeline-event" key={item.kind + item.id}><div className="timeline-node" /><div className="timeline-date">{new Date(item.createdAt).toLocaleString()}</div><div className="timeline-content"><span>{item.kind === 'memory' ? 'WRITTEN MEMORY' : 'MEDIA ARCHIVE'}</span><h3>{item.title}</h3>{item.kind === 'memory' ? <p>{item.detail}</p> : <div className="timeline-media"><AssetPreview asset={activeAssets.find((asset) => asset.id === item.id)!} /></div>}</div></article>)}</div>}</section>}
                {activeApp === 'achievements' && <section className="achievement-page"><div className="gallery-toolbar"><div><div className="eyebrow">PLAYER PROGRESSION / COLLECTION</div><h2>Every step leaves a trace.</h2><p>Milestones unlock automatically from your saved progress. No streak penalties or expiring rewards.</p></div><div className="achievement-counter"><strong>{unlockedAchievements.filter((item) => item.unlocked).length}</strong><span>/ {unlockedAchievements.length} UNLOCKED</span></div></div><div className="achievement-grid">{unlockedAchievements.map((item, index) => <article className={'achievement-card ' + (item.unlocked ? 'unlocked' : 'locked')} key={item.id}><div className="achievement-glyph">{item.unlocked ? '✦' : '◇'}</div><div className="eyebrow">COLLECTIBLE / {String(index + 1).padStart(2, '0')}</div><h3>{item.title}</h3><p>{item.detail}</p><span>{item.unlocked ? 'UNLOCKED' : 'LOCKED'}</span></article>)}</div></section>}
        {activeApp === 'questions' && <section className="question-system">
          <div className="question-toolbar"><div><div className="eyebrow">QUESTION DATABASE / {QUESTION_BANK.length} PROMPTS</div><h2>Discover each other.</h2><p>Answer as the active player. Answers are separated by player account. Shared answers are visible to the paired account; private answers remain hidden.</p></div><div className="question-progress"><strong>{answers.filter((item) => item.profileId === activeProfile?.id).length}</strong><span>ANSWERED BY {activeProfile?.displayName.toUpperCase()}</span></div></div>
          <div className="category-strip"><button className={questionCategory === 'All' ? 'selected' : ''} onClick={() => setQuestionCategory('All')}>ALL</button>{QUESTION_CATEGORIES.map((category) => <button key={category} className={questionCategory === category ? 'selected' : ''} onClick={() => setQuestionCategory(category)}>{category.toUpperCase()}</button>)}</div>
          <div className="question-workspace">
            <aside className="question-index"><div className="panel-heading">PROMPT INDEX <span>{visibleQuestions.length} ITEMS</span></div>{visibleQuestions.map((question) => <button key={question.id} className={'question-index-item ' + (selectedQuestion.id === question.id ? 'selected' : '')} onClick={() => setSelectedQuestionId(question.id)}><span>{question.category}</span><strong>{question.prompt}</strong>{answers.some((item) => item.profileId === activeProfile?.id && item.questionId === question.id) && <i>✓</i>}</button>)}</aside>
            <div className="question-detail">
              <article className="question-feature"><div className="hero-kicker">{selectedQuestion.category.toUpperCase()} / {selectedQuestion.id.toUpperCase()} · {selectedQuestion.type.replace('_',' ').toUpperCase()}</div><h2>{selectedQuestion.prompt}</h2><p>{selectedQuestion.type === 'text' ? 'There is no correct answer. Write as much or as little as you want.' : 'Choose the response that best represents your preference. You can update it at any time.'}</p></article>
              <form className="editor-panel answer-editor" onSubmit={saveQuestionAnswer}><div className="panel-heading">PLAYER RESPONSE <span>{activeProfile?.displayName.toUpperCase()}</span></div>
                {selectedQuestion.type === 'text' && <textarea value={answerDraft} onChange={(event) => setAnswerDraft(event.target.value)} rows={5} maxLength={1200} placeholder="Your answer..." required />}
                {selectedQuestion.type === 'single_choice' && <div className="choice-list">{(selectedQuestion.options ?? []).map((option) => <label className="choice-option" key={option}><input type="radio" name="question-choice" value={option} checked={answerDraft === option} onChange={() => setAnswerDraft(option)} />{option}</label>)}</div>}
                {selectedQuestion.type === 'image_choice' && <div className="image-choice-grid">{(selectedQuestion.options ?? []).map((option) => <button type="button" className={answerDraft === option ? 'selected' : ''} key={option} onClick={() => setAnswerDraft(option)}><span>{option.split(' ')[0]}</span><strong>{option.slice(option.indexOf(' ') + 1)}</strong></button>)}</div>}
                {selectedQuestion.type === 'multi_choice' && <div className="choice-list">{(selectedQuestion.options ?? []).map((option) => { const chosen = readArrayAnswer(answerDraft); return <label className="choice-option" key={option}><input type="checkbox" checked={chosen.includes(option)} onChange={(event) => setAnswerDraft(JSON.stringify(event.target.checked ? [...chosen, option] : chosen.filter((item) => item !== option)))} />{option}</label>; })}</div>}
                {selectedQuestion.type === 'scale' && <div className="scale-answer"><input type="range" min={selectedQuestion.min ?? 1} max={selectedQuestion.max ?? 5} value={Number(answerDraft) || 3} onChange={(event) => setAnswerDraft(event.target.value)} /><div><span>NOT MUCH</span><strong>{Number(answerDraft) || 3} / {selectedQuestion.max ?? 5}</strong><span>A LOT</span></div></div>}
                {selectedQuestion.type === 'ranking' && <div className="ranking-list">{readArrayAnswer(answerDraft).map((option, index, list) => <div className="ranking-option" key={option}><strong>{index + 1}. {option}</strong><div><button type="button" disabled={index === 0} onClick={() => setAnswerDraft(JSON.stringify(list.map((item, i) => i === index ? list[index - 1] : i === index - 1 ? list[index] : item)))}>UP</button><button type="button" disabled={index === list.length - 1} onClick={() => setAnswerDraft(JSON.stringify(list.map((item, i) => i === index ? list[index + 1] : i === index + 1 ? list[index] : item)))}>DOWN</button></div></div>)}</div>}
                <label htmlFor="answer-visibility">WHO CAN SEE THIS ANSWER?</label><select id="answer-visibility" value={answerVisibility} onChange={(event) => setAnswerVisibility(event.target.value as 'private' | 'shared')}><option value="private">Private — visible only to your account</option><option value="shared">Shared — visible to your paired account</option></select><button className="primary-button" type="submit">SAVE ANSWER ↗</button></form>
              <article className="comparison-panel"><div className="panel-heading">TWO-PLAYER COMPARISON <span>OPT-IN ONLY</span></div>{profiles.length < 2 ? <p>Create the second local player profile to compare answers.</p> : profiles.map((profile) => { const response = answers.find((item) => item.profileId === profile.id && item.questionId === selectedQuestion.id); return <div className="comparison-row" key={profile.id}><strong>{profile.avatar} {profile.displayName}</strong><p>{response?.visibility === 'shared' ? displayAnswer(selectedQuestion, response.answer) : response ? 'Private answer — hidden from comparison.' : 'Not answered yet.'}</p></div>; })}<p className="privacy-note">Private answers are never shown to the paired account. Shared answers appear only after their owner opts in.</p></article>
            </div>
          </div>
        </section>}

        {activeApp === 'games' && <section className="games-page"><div className="games-grid">
          <article className="game-card"><div className="game-icon">⌗</div><div className="eyebrow">LOGIC / 001 · PLAYABLE</div><h2>Signal Sequence</h2><p>Choose a difficulty, memorize the number pattern, then reproduce it after the preview hides.</p><label className="sequence-difficulty" htmlFor="sequence-difficulty">DIFFICULTY<select id="sequence-difficulty" value={sequenceDifficulty} disabled={sequenceVisible} onChange={(event) => setSequenceDifficulty(event.target.value as SequenceDifficulty)}><option value="easy">EASY · 4 DIGITS</option><option value="normal">NORMAL · 5 DIGITS</option><option value="hard">HARD · 7 DIGITS</option></select></label><div className="sequence-display">{sequenceVisible ? sequenceTarget.join('  ·  ') : sequenceTarget.length ? Array.from({ length: sequenceTarget.length }, () => '●').join('  ') : Array.from({ length: sequenceLengthForDifficulty(sequenceDifficulty) }, () => '—').join('  ')}</div><div className="sequence-pad">{[1,2,3,4].map((digit) => <button key={digit} disabled={sequenceVisible || sequenceTarget.length === 0 || sequenceInput.length >= sequenceTarget.length} onClick={() => setSequenceInput((value) => value.length < sequenceTarget.length ? value + digit : value)}>{digit}</button>)}</div><div className="sequence-entry">{sequenceInput.split('').join(' · ') || 'YOUR INPUT'}</div><div className="game-actions"><button onClick={startSequenceGame} disabled={sequenceVisible}>NEW SEQUENCE</button><button onClick={() => setSequenceInput('')} disabled={sequenceInput.length === 0}>CLEAR</button><button onClick={checkSequenceGame} disabled={sequenceVisible || sequenceInput.length !== sequenceTarget.length || sequenceTarget.length === 0}>CHECK</button></div><p className="game-result">{sequenceResult}</p></article>
          <article className="game-card"><div className="game-icon">⌘</div><div className="eyebrow">TECH LAB / 002 · SYNTHETIC DATA</div><h2>Cybersecurity Lab</h2><p>Review fictional training events. Which signal is the strongest indicator of a possible account attack?</p><div className="lab-log"><div>[09:10:02] TEST-NODE-04 · routine time sync</div><div>[09:10:08] TEST-NODE-02 · scheduled backup</div><div>[09:10:14] TEST-USER-17 · authentication rejected</div><div>[09:10:21] TEST-USER-17 · authentication rejected</div><div>[09:10:33] TEST-USER-17 · authentication rejected</div><div>[09:10:42] TEST-NODE-08 · normal DNS request</div></div><div className="lab-options"><button className={labChoice === 'auth-burst' ? 'selected' : ''} onClick={() => setLabChoice('auth-burst')}>Repeated authentication failures from one test account</button><button className={labChoice === 'backup' ? 'selected' : ''} onClick={() => setLabChoice('backup')}>A scheduled backup event</button><button className={labChoice === 'dns' ? 'selected' : ''} onClick={() => setLabChoice('dns')}>A routine DNS request</button><button className={labChoice === 'time' ? 'selected' : ''} onClick={() => setLabChoice('time')}>A routine time synchronization event</button></div><button onClick={submitLabAnswer} disabled={!labChoice}>ANALYZE SIGNAL</button><p className="game-result">{labSolved ? 'CORRECT. A cluster of repeated failures deserves investigation in this fictional scenario.' : labChoice ? 'Not the strongest signal. Review the repeated events and try again.' : 'Select a signal to analyze.'}</p></article>
          <article className="game-card memory-game-card"><div className="game-icon">▦</div><div className="eyebrow">MEMORY / 003 · PLAYABLE</div><h2>Memory Match</h2><p>Reveal two cards per move. Match all six symbol pairs using the fewest moves.</p><div className="memory-game-status"><span>MOVES <strong>{memoryMoves}</strong></span><span>PAIRS <strong>{memoryMatchedPairs.length} / 6</strong></span></div>{memoryDeck.length === 0 ? <div className="memory-game-empty"><span>▦</span><strong>READY TO PLAY</strong><small>12 cards · 6 matching pairs</small></div> : <div className="memory-game-grid">{memoryDeck.map((card, index) => { const revealed = memoryOpenCards.includes(card.id) || memoryMatchedPairs.includes(card.pairId); const matched = memoryMatchedPairs.includes(card.pairId); return <button key={card.id} type="button" className={'memory-game-tile ' + (revealed ? 'revealed' : '') + (matched ? 'matched' : '')} aria-label={matched ? 'Matched ' + card.glyph : revealed ? 'Revealed card ' + (index + 1) : 'Reveal card ' + (index + 1)} disabled={matched || memoryLocked} onClick={() => revealMemoryCard(card)}>{revealed ? card.glyph : '·'}</button>; })}</div>}<button className="memory-game-start" onClick={startMemoryGame}>{memoryDeck.length === 0 ? 'START MEMORY GAME' : allPairsFound(memoryDeck, memoryMatchedPairs) ? 'PLAY AGAIN' : 'RESET GAME'}</button><p className="game-result">{memoryDeck.length > 0 && allPairsFound(memoryDeck, memoryMatchedPairs) ? 'ALL PAIRS FOUND. You completed the garden memory challenge in ' + memoryMoves + ' moves.' : memoryDeck.length > 0 ? 'Find every pair. A mismatched pair hides after a short pause.' : 'Start a new board to begin.'}</p></article>
        </div></section>}

        {activeApp === 'terminal' && <section className="terminal-panel"><div className="terminal-title"><span>LOCAL APP TERMINAL</span><span>NO OS SHELL ACCESS</span></div><div className="terminal-output" role="log" aria-live="polite">{terminalLines.map((line, index) => <div key={index}>{line}</div>)}</div><form className="terminal-form" onSubmit={runCommand}><label htmlFor="terminal-command">&gt;</label><input id="terminal-command" value={terminalInput} onChange={(event) => setTerminalInput(event.target.value)} placeholder="type help" autoComplete="off" /><button type="submit">EXECUTE</button></form></section>}

        {activeApp === 'settings' && <section className="settings-grid"><article className="editor-panel"><div className="panel-heading">PLAYER PROFILES <span>{profiles.length} / 2</span></div>{profiles.map((profile) => <div className="profile-row" key={profile.id}><span>{profile.avatar}</span><strong>{profile.displayName}</strong><small>{profile.ownerId && profile.ownerId !== cloudUserId ? 'PAIRED PLAYER' : profile.id.slice(0, 8)}</small>{!profile.ownerId || profile.ownerId === cloudUserId ? <button onClick={() => void switchProfile(profile)}>SWITCH</button> : <small>READ-ONLY</small>}</div>)}<p className="privacy-note">Guest profiles are stored locally and can sync to this browser's anonymous cloud identity when connected. Two-account pairing is available through one-time invites. Account recovery is not implemented yet.</p></article><article className="editor-panel"><div className="panel-heading">PLAYER PAIRING <span>{pairStatus?.status?.toUpperCase() ?? 'NOT CONNECTED'}</span></div>{!cloudUserId ? <p>Cloud identity is unavailable. Pairing requires the anonymous cloud session.</p> : pairStatus?.status === 'active' ? <><p>Two accounts are paired. Private memories and answers remain private; only records marked shared are readable by the other account.</p><p className="privacy-note">Pair ID: {pairStatus.coupleId.slice(0, 8)} · {pairStatus.memberCount} members. Disconnecting revokes both members' access to shared cloud records; it does not delete either person's own data.</p><button className="secondary-button danger-button" disabled={pairBusy} onClick={() => void disconnectPair()}>{pairBusy ? 'DISCONNECTING…' : 'DISCONNECT THIS PAIR'}</button></> : pairStatus?.status === 'pending' ? <><p>Invite created. It can be used once by one other account. If the original code is no longer available, generate a replacement.</p><div className="invite-code">{inviteCode || 'Invite token is stored only in the creating session. Keep it safe.'}</div>{inviteCode ? <button className="secondary-button" onClick={() => { void navigator.clipboard.writeText(inviteCode).then(() => showToast('Invite code copied.')).catch(() => showToast('Clipboard unavailable; select and copy the code.')); }}>COPY INVITE CODE</button> : <button className="secondary-button" disabled={pairBusy} onClick={() => void createInvite()}>GENERATE REPLACEMENT INVITE</button>}</> : <><p>Create a one-time invite for the other player, or enter an invite code received from them. No email or password is required.</p><button className="secondary-button" disabled={pairBusy} onClick={() => void createInvite()}>CREATE ONE-TIME INVITE</button><form className="pair-join-form" onSubmit={joinInvite}><label htmlFor="pair-code">INVITE CODE</label><input id="pair-code" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, 32))} maxLength={32} placeholder="32-character code" autoComplete="off" /><button className="primary-button" disabled={pairBusy || joinCode.length !== 32} type="submit">JOIN PAIR ↗</button></form></>}<p className="privacy-note">Invite codes are one-time, high-entropy tokens. Do not post them publicly. Anonymous sessions cannot currently be recovered if browser storage is cleared.</p></article><article className="editor-panel backup-panel"><div className="panel-heading">BACKUP & RESTORE <span>LOCAL DATA</span></div><p>Export an encrypted copy of local profiles, memories, answers, photos, audio, workspace files, achievements, private event reminders and Pixel World progress/checkpoints. New backups use AES-256-GCM; legacy unencrypted v1 backups can still be imported.</p><label className="backup-passphrase-field">BACKUP PASSPHRASE<input type="password" value={backupPassphrase} onChange={(event) => setBackupPassphrase(event.target.value.slice(0,256))} minLength={12} maxLength={256} autoComplete="new-password" placeholder="12–256 characters" /><small>Used for encrypted export and encrypted imports. Not stored. Keep it separately.</small></label><div className="backup-actions"><button className="primary-button" disabled={backupBusy || backupPassphrase.length < 12} onClick={() => void exportBackup()}>{backupBusy ? 'PROCESSING…' : 'EXPORT BACKUP ↓'}</button><label className="secondary-button backup-import-button">{backupBusy ? 'VALIDATING…' : 'SELECT BACKUP ↑'}<input type="file" accept=".json,application/json" disabled={backupBusy} onChange={(event) => void selectBackupFile(event)} /></label></div>{backupCandidate && <div className="backup-review"><div className="panel-heading">RESTORE REVIEW <span>VALIDATED</span></div><strong>{backupCandidate.name}</strong><div className="backup-summary"><span>{backupCandidate.data.profiles.length} profiles</span><span>{backupCandidate.data.memories.length} memories</span><span>{backupCandidate.data.answers.length} answers</span><span>{backupCandidate.data.assets.length} media files</span><span>{backupCandidate.data.virtualFiles.length} workspace files</span><span>{backupCandidate.data.achievements.length} achievements</span><span>{backupCandidate.data.events.length} private events</span><span>{backupCandidate.data.worldProgress.length} world saves</span></div><p>Restore merges records into this browser. Existing local data is not deleted; matching IDs are updated. When cloud sync is enabled, restored local records may sync to this anonymous account on the next connection.</p><div className="backup-actions"><button className="primary-button" disabled={backupBusy} onClick={() => void restoreBackup()}>{backupBusy ? 'RESTORING…' : 'CONFIRM RESTORE'}</button><button className="secondary-button" disabled={backupBusy} onClick={() => setBackupCandidate(null)}>CANCEL</button></div></div>}<p className="privacy-note">Limits: 100 MB per backup, 75 MB combined media, 15 MB per media file. Only local player data is included; the paired player's private data is excluded. New exports use AES-256-GCM encryption. Legacy unencrypted v1 backups can still be imported. Losing the passphrase makes an encrypted backup unrecoverable.</p></article></section>}
      </section>
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}