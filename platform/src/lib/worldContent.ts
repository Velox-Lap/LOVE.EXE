import type { WorldProgress } from '../types';

export const WORLD_WIDTH = 12;
export const WORLD_HEIGHT = 8;

export const WORLD_ZONE_IDS = ['signal-garden', 'neon-ruins', 'aurora-archive'] as const;
export type WorldZoneId = (typeof WORLD_ZONE_IDS)[number];

export const WORLD_ITEM_IDS = [
  'memory-shard', 'signal-core', 'dream-fragment',
  'rust-key', 'neon-chip', 'echo-fragment',
  'archive-key', 'aurora-core', 'star-map', 'cipher-seal'
] as const;
export type WorldItemId = (typeof WORLD_ITEM_IDS)[number];

export type WorldItemDefinition = {
  id: WorldItemId;
  x: number;
  y: number;
  glyph: string;
  label: string;
  detail: string;
};

export type WorldDialogueChoice = {
  id: string;
  label: string;
  response: string;
};

export type WorldZoneDefinition = {
  id: WorldZoneId;
  order: number;
  title: string;
  subtitle: string;
  description: string;
  spawn: { x: number; y: number };
  beacon: { x: number; y: number };
  blocked: readonly string[];
  items: readonly WorldItemDefinition[];
  npc: { id: string; name: string; x: number; y: number; introduction: string; choices: readonly WorldDialogueChoice[] };
  quest: { id: string; title: string; description: string; objective: string; reward: { id: string; label: string; glyph: string } };
};

export const WORLD_ZONES: readonly WorldZoneDefinition[] = [
  {
    id: 'signal-garden',
    order: 1,
    title: 'The Signal Garden',
    subtitle: 'ZONE 01 / THE FIRST LIGHT',
    description: 'A quiet garden where memories have scattered into three signal fragments. Recover them and restore the central beacon.',
    spawn: { x: 1, y: 1 },
    beacon: { x: 6, y: 3 },
    blocked: ['4,0','4,1','4,2','4,3','8,2','8,3','8,4','8,5','1,6','2,6','3,6','9,6','10,6'],
    items: [
      { id: 'memory-shard', x: 3, y: 2, glyph: '◆', label: 'Memory Shard', detail: 'A fragment holding the first memory.' },
      { id: 'signal-core', x: 9, y: 1, glyph: '✦', label: 'Signal Core', detail: 'A pulse that can reconnect distant places.' },
      { id: 'dream-fragment', x: 7, y: 6, glyph: '◇', label: 'Dream Fragment', detail: 'A small piece of a future not yet written.' }
    ],
    npc: {
      id: 'nova',
      name: 'NOVA',
      x: 2,
      y: 5,
      introduction: 'The garden remembers every visitor. Its three fragments are scattered, but none of them has to be found alone.',
      choices: [
        { id: 'garden-hint', label: 'Ask where to begin', response: 'Look east for the Memory Shard, then follow the path north for the Signal Core. The Dream Fragment rests in the lower garden.' },
        { id: 'garden-history', label: 'Ask about the garden', response: 'This place was built from small moments. The beacon does not create memories; it gives them a place to meet.' },
        { id: 'garden-promise', label: 'Make a promise to return', response: 'NOVA records your promise. The central beacon is at 6,3. Return there after recovering every fragment.' }
      ]
    },
    quest: {
      id: 'restore-signal-garden',
      title: 'Restore the Signal Garden',
      description: 'Recover the three lost fragments and return to the central beacon.',
      objective: 'Collect 3 fragments, then interact at the beacon.',
      reward: { id: 'memory-seed', label: 'Memory Seed', glyph: '✿' }
    }
  },
  {
    id: 'neon-ruins',
    order: 2,
    title: 'The Neon Ruins',
    subtitle: 'ZONE 02 / ECHOES OF THE CITY',
    description: 'An abandoned city still hums beneath its neon signs. Find its key, recover the signal chip and reunite Echo with the city core.',
    spawn: { x: 1, y: 1 },
    beacon: { x: 6, y: 3 },
    blocked: ['5,0','5,1','5,2','5,3','8,4','8,5','2,6','3,6','10,2','10,3'],
    items: [
      { id: 'rust-key', x: 3, y: 1, glyph: '⚿', label: 'Rust Key', detail: 'A key to the old transit relay.' },
      { id: 'neon-chip', x: 9, y: 2, glyph: '▣', label: 'Neon Chip', detail: 'A data chip that still carries a faint glow.' },
      { id: 'echo-fragment', x: 7, y: 6, glyph: '◈', label: 'Echo Fragment', detail: 'A voiceprint from the city before the blackout.' }
    ],
    npc: {
      id: 'echo',
      name: 'ECHO',
      x: 2,
      y: 5,
      introduction: 'I kept the last light on. The city is not lost; it is waiting for someone to listen.',
      choices: [
        { id: 'ruins-route', label: 'Ask for a route', response: 'The Rust Key is close to the western lane. The Neon Chip is beyond the broken transit wall, and my Echo Fragment lies in the southern plaza.' },
        { id: 'ruins-memory', label: 'Ask what happened', response: 'The city went dark when its relay lost the key, its chip and the voiceprint that authenticated the signal.' },
        { id: 'ruins-help', label: 'Offer to help Echo', response: 'Recover the three objects and bring them back to the beacon. I will help wake the relay.' }
      ]
    },
    quest: {
      id: 'wake-neon-relay',
      title: 'Wake the Neon Relay',
      description: 'Recover the key, chip and voiceprint. Restore the relay at the central beacon.',
      objective: 'Collect 3 city relics, then interact at the beacon.',
      reward: { id: 'neon-emblem', label: 'Neon Emblem', glyph: '✧' }
    }
  },
  {
    id: 'aurora-archive',
    order: 3,
    title: 'The Aurora Archive',
    subtitle: 'ZONE 03 / THE LAST RECORD',
    description: 'A library beyond the city stores the memories of the whole world. Retrieve four archive records and complete the final restoration.',
    spawn: { x: 1, y: 1 },
    beacon: { x: 6, y: 3 },
    blocked: ['4,1','4,2','4,3','7,4','8,4','9,4','2,6','3,6','9,1','10,1'],
    items: [
      { id: 'archive-key', x: 3, y: 1, glyph: '⚿', label: 'Archive Key', detail: 'A key cut from the archive entrance code.' },
      { id: 'aurora-core', x: 10, y: 2, glyph: '✺', label: 'Aurora Core', detail: 'The light source at the centre of the archive.' },
      { id: 'star-map', x: 2, y: 5, glyph: '✧', label: 'Star Map', detail: 'A map of every signal that reached the archive.' },
      { id: 'cipher-seal', x: 9, y: 6, glyph: '⌘', label: 'Cipher Seal', detail: 'The final seal that protects the stored memories.' }
    ],
    npc: {
      id: 'atlas',
      name: 'ATLAS',
      x: 2,
      y: 4,
      introduction: 'Welcome to the last record. Every recovered signal has led here. The archive will open only when its records are complete.',
      choices: [
        { id: 'archive-map', label: 'Ask about the archive map', response: 'The Archive Key is near the entrance, the Aurora Core is in the east wing, and the Cipher Seal lies south-east. The Star Map is kept in the western reading room.' },
        { id: 'archive-purpose', label: 'Ask why the archive exists', response: 'A record is not a chain. It is a way to remember what mattered and decide what to build next.' },
        { id: 'archive-future', label: 'Ask what happens after this', response: 'When the beacon is restored, the archive will preserve your journey. What comes next is yours to choose.' }
      ]
    },
    quest: {
      id: 'open-aurora-archive',
      title: 'Open the Aurora Archive',
      description: 'Recover all four archive records and activate the final beacon.',
      objective: 'Collect 4 archive records, then interact at the beacon.',
      reward: { id: 'aurora-crown', label: 'Aurora Crown', glyph: '✦' }
    }
  }
] as const;

export const WORLD_ZONE_BY_ID = Object.fromEntries(WORLD_ZONES.map((zone) => [zone.id, zone])) as Record<WorldZoneId, WorldZoneDefinition>;

export function isWorldZoneId(value: unknown): value is WorldZoneId {
  return typeof value === 'string' && (WORLD_ZONE_IDS as readonly string[]).includes(value);
}

export function isWorldItemId(value: unknown): value is WorldItemId {
  return typeof value === 'string' && (WORLD_ITEM_IDS as readonly string[]).includes(value);
}

export function createInitialWorldProgress(zoneId: WorldZoneId): WorldProgress {
  const zone = WORLD_ZONE_BY_ID[zoneId];
  return {
    zoneId,
    x: zone.spawn.x,
    y: zone.spawn.y,
    collected: [],
    questComplete: false,
    checkpoint: { ...zone.spawn },
    inventory: [],
    dialogueChoices: {}
  };
}

export function isWorldZoneUnlocked(
  zoneId: WorldZoneId,
  localProgress: Partial<Record<WorldZoneId, WorldProgress>>,
  sharedCompleted: readonly WorldZoneId[] = []
): boolean {
  const zone = WORLD_ZONE_BY_ID[zoneId];
  if (zone.order === 1) return true;
  const previous = WORLD_ZONES[zone.order - 2];
  return Boolean(localProgress[previous.id]?.questComplete || sharedCompleted.includes(previous.id));
}
