export const WORLD_FRAGMENT_IDS = ['memory-shard', 'signal-core', 'dream-fragment'] as const;
export type WorldFragmentId = (typeof WORLD_FRAGMENT_IDS)[number];
export type SharedWorldPosition = { userId: string; profileId: string; x: number; y: number; updatedAt: string };

const WORLD_FRAGMENT_SET = new Set<string>(WORLD_FRAGMENT_IDS);

export function mergeWorldFragments(...collections: readonly string[][]): WorldFragmentId[] {
  const merged = new Set<WorldFragmentId>();
  for (const collection of collections) {
    for (const fragment of collection) {
      if (WORLD_FRAGMENT_SET.has(fragment)) merged.add(fragment as WorldFragmentId);
    }
  }
  return WORLD_FRAGMENT_IDS.filter((fragment) => merged.has(fragment));
}

export function isValidWorldPosition(x: unknown, y: unknown): x is number {
  return Number.isInteger(x) && Number.isInteger(y) && Number(x) >= 0 && Number(x) < 12 && Number(y) >= 0 && Number(y) < 8;
}
