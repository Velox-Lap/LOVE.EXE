import { describe, expect, it } from 'vitest';
import { isValidWorldPosition, mergeWorldFragments } from './worldSync';

describe('shared Pixel World state', () => {
  it('merges remote and local fragments in a stable map order', () => {
    expect(mergeWorldFragments(['signal-core'], ['memory-shard'], ['signal-core', 'dream-fragment']))
      .toEqual(['memory-shard', 'signal-core', 'dream-fragment']);
  });

  it('drops unknown fragment IDs and duplicate values', () => {
    expect(mergeWorldFragments(['admin-unlock', 'memory-shard', 'memory-shard']))
      .toEqual(['memory-shard']);
  });

  it('accepts only integer positions inside the world bounds', () => {
    expect(isValidWorldPosition(0, 0)).toBe(true);
    expect(isValidWorldPosition(11, 7)).toBe(true);
    expect(isValidWorldPosition(12, 7)).toBe(false);
    expect(isValidWorldPosition(2.5, 3)).toBe(false);
    expect(isValidWorldPosition('3', 2)).toBe(false);
    expect(isValidWorldPosition(3, -1)).toBe(false);
  });
});
