import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { storage } from './lib/storage';
import { cloudEnabled, connectCloud, loadCloudData, removeCloudMemory, syncMemory, syncProfile } from './lib/cloud';
import type { AppId, MemoryRecord, PlayerProfile } from './types';

const APP_ITEMS: { id: AppId; label: string; icon: string; hint: string }[] = [
  { id: 'overview', label: 'System Overview', icon: '◈', hint: 'Your digital world at a glance' },
  { id: 'memories', label: 'Memory Archive', icon: '▧', hint: 'Private notes and shared moments' },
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
const makeProfile = (displayName: string, avatar: string): PlayerProfile => ({
  id: makeId(), displayName, avatar, createdAt: new Date().toISOString()
});

export default function App() {
  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<PlayerProfile | null>(null);
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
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

  useEffect(() => {
    let mounted = true;
    async function initialize() {
      try {
        const [localProfiles, localMemories, activeId] = await Promise.all([
          storage.listProfiles(), storage.listMemories(), storage.getActiveProfile()
        ]);
        let mergedProfiles = localProfiles;
        let mergedMemories = localMemories;
        try {
          const ownerId = await connectCloud();
          if (ownerId) {
            if (!mounted) return;
            setCloudUserId(ownerId);
            setCloudStatus('connected');
            const remote = await loadCloudData();
            const profileMap = new Map([...remote.profiles, ...localProfiles].map((item) => [item.id, item]));
            const memoryMap = new Map([...remote.memories, ...localMemories].map((item) => [item.id, item]));
            mergedProfiles = [...profileMap.values()];
            mergedMemories = [...memoryMap.values()];
            await Promise.all([
              ...mergedProfiles.map((item) => storage.saveProfile(item)),
              ...mergedMemories.map((item) => storage.saveMemory(item))
            ]);
            await Promise.all(mergedProfiles.map((item) => syncProfile(item, ownerId)));
            await Promise.all(mergedMemories.filter((item) => item.profileId || mergedProfiles[0]).map((item) => syncMemory(item, ownerId, item.profileId ?? mergedProfiles[0].id)));
          }
        } catch {
          if (mounted) { setCloudUserId(null); setCloudStatus('offline'); }
        }
        if (!mounted) return;
        setProfiles(mergedProfiles);
        setMemories(mergedMemories.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        setActiveProfile(mergedProfiles.find((profile) => profile.id === activeId) ?? null);
      } catch {
        if (mounted) setToast('Local database is unavailable. Use a modern browser with site storage enabled.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    void initialize();
    return () => { mounted = false; };
  }, []);

  const dailyQuestion = useMemo(() => DAILY_QUESTIONS[new Date().getDate() % DAILY_QUESTIONS.length], []);
  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2800);
  };

  async function createProfile(event: FormEvent) {
    event.preventDefault();
    const name = profileName.trim().slice(0, 32);
    if (!name) return;
    if (profiles.length >= 2) {
      showToast('This local world supports two player profiles.');
      return;
    }
    const profile = makeProfile(name, profiles.length === 0 ? '✦' : '♡');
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
    await storage.setActiveProfile(profile.id);
    setActiveProfile(profile);
    setActiveApp('overview');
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
      'system status': ['PLATFORM: 0.1.0', 'IDENTITY: LOCAL GUEST', 'STORAGE: INDEXEDDB', 'CLOUD SYNC: NOT CONFIGURED', 'DEVICE INSPECTION: DISABLED'],
      'profile list': profiles.map((profile, index) => (index + 1) + '. ' + profile.displayName + ' [' + profile.id.slice(0, 8) + ']'),
      'memory list': memories.length ? memories.map((memory, index) => (index + 1) + '. ' + memory.title) : ['No local memories yet.'],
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
          <article className="stat-panel"><div className="panel-heading">LOCAL SYSTEM STATUS <span>LIVE</span></div><div className="stat-row"><span>PLAYER PROFILES</span><strong>{profiles.length} / 2</strong></div><div className="stat-row"><span>MEMORY RECORDS</span><strong>{memories.length}</strong></div><div className="stat-row"><span>CLOUD SYNC</span><strong className={cloudStatus === 'connected' ? '' : 'warning'}>{cloudStatus.toUpperCase()}</strong></div><div className="stat-row"><span>IDENTITY MODE</span><strong>GUEST</strong></div></article>
          <article className="question-panel"><div className="panel-heading">DAILY TRANSMISSION <span>Q / {new Date().getDate()}</span></div><p>{dailyQuestion}</p><button onClick={() => setActiveApp('questions')}>OPEN QUESTION BANK ↗</button></article>
          <article className="quick-panel"><div className="panel-heading">QUICK ACCESS</div><div className="quick-actions"><button onClick={() => setActiveApp('memories')}>＋ NEW MEMORY</button><button onClick={() => setActiveApp('games')}>⌘ OPEN ARCADE</button><button onClick={() => setActiveApp('terminal')}> &gt;_ TERMINAL</button></div></article>
        </section>}

        {activeApp === 'memories' && <section className="memory-layout">
          <form className="editor-panel" onSubmit={saveMemory}><div className="panel-heading">NEW MEMORY <span>LOCAL WRITE</span></div><label htmlFor="memory-title">TITLE</label><input id="memory-title" value={memoryTitle} onChange={(event) => setMemoryTitle(event.target.value)} maxLength={80} placeholder="A moment worth saving" required /><label htmlFor="memory-body">STORY</label><textarea id="memory-body" value={memoryBody} onChange={(event) => setMemoryBody(event.target.value)} maxLength={1800} rows={6} placeholder="Write a memory. You decide what stays private." required /><label htmlFor="memory-visibility">VISIBILITY</label><select id="memory-visibility" value={memoryVisibility} onChange={(event) => setMemoryVisibility(event.target.value as 'private' | 'shared')}><option value="private">Private to this local profile (label only)</option><option value="shared">Mark as shared (local preview only)</option></select><button className="primary-button" type="submit">SAVE MEMORY ↗</button><p className="privacy-note">Shared visibility is only a label in this local preview. Cloud sharing is not active yet.</p></form>
          <div className="memory-feed"><div className="panel-heading">ARCHIVE INDEX <span>{memories.length} RECORDS</span></div>{memories.length === 0 ? <div className="empty-state"><span>▧</span><strong>NO MEMORIES INDEXED</strong><p>Create the first record using the panel.</p></div> : memories.map((memory) => <article className="memory-card" key={memory.id}><div className="memory-meta"><span>{memory.category.toUpperCase()}</span><span>{new Date(memory.createdAt).toLocaleDateString()}</span></div><h3>{memory.title}</h3><p>{memory.body}</p><div className="memory-actions"><span>{memory.visibility.toUpperCase()}</span><button onClick={() => void removeMemory(memory.id)}>DELETE</button></div></article>)}</div>
        </section>}

        {activeApp === 'questions' && <section className="question-bank"><article className="question-feature"><div className="hero-kicker">DAILY TRANSMISSION / ROTATING PROMPT</div><h2>{dailyQuestion}</h2><p>Question Bank is being built as a private preference and discovery system. Answers will be stored per player and sharing will always be optional.</p><div className="question-tags"><span>PERSONALITY</span><span>OPEN RESPONSE</span><span>OPTIONAL</span></div></article><article className="editor-panel"><div className="panel-heading">QUESTION SYSTEM STATUS</div><div className="stat-row"><span>PLANNED QUESTION LIBRARY</span><strong>200+</strong></div><div className="stat-row"><span>ANSWER FORMATS</span><strong>5</strong></div><div className="stat-row"><span>PRIVATE BY DEFAULT</span><strong>YES</strong></div><p className="privacy-note">This preview shows the daily prompt only. The full categorized question engine is scheduled for Phase 2.</p></article></section>}

        {activeApp === 'games' && <section className="games-grid"><article className="game-card"><div className="game-icon">⌗</div><div className="eyebrow">LOGIC / 001</div><h2>Signal Sequence</h2><p>Remember a short sequence and repeat it. This first platform slice includes a small playable logic prompt.</p><button onClick={() => showToast('Mini-game runtime is scheduled for Phase 4.')}>INITIALIZE GAME ↗</button></article><article className="game-card"><div className="game-icon">⌘</div><div className="eyebrow">TECH LAB / 002</div><h2>Cybersecurity Lab</h2><p>Analyze synthetic event logs and find anomalies. All challenges use fictional training data.</p><button onClick={() => showToast('Synthetic lab scenarios are scheduled for Phase 4.')}>OPEN SAFE LAB ↗</button></article><article className="game-card"><div className="game-icon">⟲</div><div className="eyebrow">CO-OP / 003</div><h2>Two-player missions</h2><p>Cooperative puzzles and shared-world actions will arrive with cloud pairing and multiplayer.</p><button onClick={() => showToast('Co-op is scheduled after pairing and authorization are ready.')}>VIEW MISSION LOG ↗</button></article></section>}

        {activeApp === 'terminal' && <section className="terminal-panel"><div className="terminal-title"><span>LOCAL APP TERMINAL</span><span>NO OS SHELL ACCESS</span></div><div className="terminal-output" role="log" aria-live="polite">{terminalLines.map((line, index) => <div key={index}>{line}</div>)}</div><form className="terminal-form" onSubmit={runCommand}><label htmlFor="terminal-command">&gt;</label><input id="terminal-command" value={terminalInput} onChange={(event) => setTerminalInput(event.target.value)} placeholder="type help" autoComplete="off" /><button type="submit">EXECUTE</button></form></section>}

        {activeApp === 'settings' && <section className="settings-grid"><article className="editor-panel"><div className="panel-heading">PLAYER PROFILES <span>{profiles.length} / 2</span></div>{profiles.map((profile) => <div className="profile-row" key={profile.id}><span>{profile.avatar}</span><strong>{profile.displayName}</strong><small>{profile.id.slice(0, 8)}</small><button onClick={() => void switchProfile(profile)}>SWITCH</button></div>)}<p className="privacy-note">Guest profiles are stored only in this browser database. Save recovery and cloud pairing are not implemented yet.</p></article><article className="editor-panel"><div className="panel-heading">DATA CONTROL</div><p>All current records remain in this browser. Cloud sync is not configured.</p><button className="secondary-button" onClick={() => showToast('Export and recovery tools are scheduled for Phase 1.')}>EXPORT / RECOVERY</button><p className="privacy-note">Do not store passwords, account credentials, or other secrets in this application.</p></article></section>}
      </section>
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}