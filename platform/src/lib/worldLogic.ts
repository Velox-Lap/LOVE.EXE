import type { WorldProgress } from '../types';

export type WorldItemPosition = { id: string; x: number; y: number; label: string };
export type WorldMap = { width: number; height: number; blocked: Set<string>; items: WorldItemPosition[] };

export function stepWorld(current: WorldProgress, dx: number, dy: number, map: WorldMap): { progress: WorldProgress; collectedItem: WorldItemPosition | null } {
  const x = current.x + dx;
  const y = current.y + dy;
  if (x < 0 || x >= map.width || y < 0 || y >= map.height || map.blocked.has(x + ',' + y)) {
    return { progress: current, collectedItem: null };
  }
  const collectedItem = map.items.find((item) => item.x === x && item.y === y && !current.collected.includes(item.id)) ?? null;
  const collected = collectedItem ? [...current.collected, collectedItem.id] : current.collected;
  return {
    progress: { x, y, collected, questComplete: collected.length === map.items.length },
    collectedItem
  };
}

export function completeWorldQuestAtBeacon(
  current: WorldProgress,
  collectedFragments: string[],
  requiredFragments: string[],
  beacon: { x: number; y: number }
): WorldProgress {
  const hasEveryFragment = requiredFragments.length > 0
    && requiredFragments.every((fragment) => collectedFragments.includes(fragment));
  if (!hasEveryFragment || current.x !== beacon.x || current.y !== beacon.y) return current;
  return { ...current, collected: [...new Set([...current.collected, ...collectedFragments])], questComplete: true };
}
