import { describe, expect, it } from 'vitest';
import {
  createInitialWorldProgress,
  isWorldZoneUnlocked,
  WORLD_HEIGHT,
  WORLD_ITEM_IDS,
  WORLD_ZONE_IDS,
  WORLD_ZONES
} from './worldContent';
import type { WorldProgress } from '../types';

function reachableTiles(zone: (typeof WORLD_ZONES)[number]): Set<string> {
  const blocked = new Set(zone.blocked);
  const visited = new Set<string>();
  const queue = [{ ...zone.spawn }];
  while (queue.length) {
    const current = queue.shift()!;
    const key = current.x + ',' + current.y;
    if (current.x < 0 || current.x >= 12 || current.y < 0 || current.y >= WORLD_HEIGHT || blocked.has(key) || visited.has(key)) continue;
    visited.add(key);
    queue.push(
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 }
    );
  }
  return visited;
}

describe('LOVE.EXE multi-zone campaign content', () => {
  it('defines three zones in a stable campaign order', () => {
    expect(WORLD_ZONES.map((zone) => zone.id)).toEqual([...WORLD_ZONE_IDS]);
    expect(WORLD_ZONES.map((zone) => zone.order)).toEqual([1, 2, 3]);
  });

  it('uses unique collectible IDs across the campaign', () => {
    const itemIds = WORLD_ZONES.flatMap((zone) => zone.items.map((item) => item.id));
    expect(new Set(itemIds).size).toBe(itemIds.length);
    expect(itemIds.slice().sort()).toEqual([...WORLD_ITEM_IDS].sort());
  });

  it('keeps every objective, NPC and beacon reachable from the zone spawn', () => {
    for (const zone of WORLD_ZONES) {
      const reachable = reachableTiles(zone);
      const targets = [
        ...zone.items.map((item) => item.x + ',' + item.y),
        zone.npc.x + ',' + zone.npc.y,
        zone.beacon.x + ',' + zone.beacon.y
      ];
      expect(targets.every((target) => reachable.has(target)), zone.id + ' has an unreachable target').toBe(true);
    }
  });

  it('keeps spawn, beacon, NPC and items on separate walkable tiles', () => {
    for (const zone of WORLD_ZONES) {
      const points = [
        zone.spawn.x + ',' + zone.spawn.y,
        zone.beacon.x + ',' + zone.beacon.y,
        zone.npc.x + ',' + zone.npc.y,
        ...zone.items.map((item) => item.x + ',' + item.y)
      ];
      expect(new Set(points).size, zone.id + ' has overlapping objectives').toBe(points.length);
      expect(zone.blocked.some((tile) => points.includes(tile)), zone.id + ' places an objective inside a wall').toBe(false);
    }
  });

  it('requires the prior zone quest before unlocking the next region', () => {
    const initial: Partial<Record<(typeof WORLD_ZONE_IDS)[number], WorldProgress>> = {
      'signal-garden': createInitialWorldProgress('signal-garden'),
      'neon-ruins': createInitialWorldProgress('neon-ruins'),
      'aurora-archive': createInitialWorldProgress('aurora-archive')
    };
    expect(isWorldZoneUnlocked('signal-garden', initial)).toBe(true);
    expect(isWorldZoneUnlocked('neon-ruins', initial)).toBe(false);
    expect(isWorldZoneUnlocked('aurora-archive', initial)).toBe(false);
    initial['signal-garden'] = { ...initial['signal-garden']!, questComplete: true };
    expect(isWorldZoneUnlocked('neon-ruins', initial)).toBe(true);
    expect(isWorldZoneUnlocked('aurora-archive', initial)).toBe(false);
    initial['neon-ruins'] = { ...initial['neon-ruins']!, questComplete: true };
    expect(isWorldZoneUnlocked('aurora-archive', initial)).toBe(true);
  });

  it('uses each region spawn and initializes independent inventory/dialogue records', () => {
    for (const zone of WORLD_ZONES) {
      expect(createInitialWorldProgress(zone.id)).toMatchObject({
        zoneId: zone.id,
        x: zone.spawn.x,
        y: zone.spawn.y,
        collected: [],
        questComplete: false,
        checkpoint: zone.spawn,
        inventory: [],
        dialogueChoices: {}
      });
    }
  });
});
