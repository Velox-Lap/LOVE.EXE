import { WORLD_ITEM_IDS, WORLD_ZONE_IDS } from './worldContent';
import type { WorldItemId, WorldZoneId } from './worldContent';

export const WORLD_FRAGMENT_IDS = ['memory-shard', 'signal-core', 'dream-fragment'] as const;
export type WorldFragmentId = (typeof WORLD_FRAGMENT_IDS)[number];
export type SharedWorldPosition = { userId: string; profileId: string; zoneId: WorldZoneId; x: number; y: number; updatedAt: string };

const WORLD_ITEM_SET = new Set<string>(WORLD_ITEM_IDS);

export function mergeWorldItems(...collections: readonly string[][]): WorldItemId[] {
  const merged = new Set<WorldItemId>();
  for (const collection of collections) {
    for (const item of collection) {
      if (WORLD_ITEM_SET.has(item)) merged.add(item as WorldItemId);
    }
  }
  return WORLD_ITEM_IDS.filter((item) => merged.has(item));
}

/** Backward-compatible alias used by legacy Signal Garden saves. */
export function mergeWorldFragments(...collections: readonly string[][]): WorldFragmentId[] {
  const valid = new Set<string>(WORLD_FRAGMENT_IDS);
  return mergeWorldItems(...collections).filter((item) => valid.has(item)) as WorldFragmentId[];
}

export function isValidWorldZone(value: unknown): value is WorldZoneId {
  return typeof value === 'string' && (WORLD_ZONE_IDS as readonly string[]).includes(value);
}

export function isValidWorldPosition(x: unknown, y: unknown, width = 12, height = 8): x is number {
  return Number.isInteger(x) && Number.isInteger(y) && Number(x) >= 0 && Number(x) < width && Number(y) >= 0 && Number(y) < height;
}
