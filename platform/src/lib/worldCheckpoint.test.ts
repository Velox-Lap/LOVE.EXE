import { describe, expect, it } from 'vitest';
import { returnToWorldCheckpoint, setWorldCheckpoint } from './worldCheckpoint';
import type { WorldProgress } from '../types';

describe('Pixel World checkpoints', () => {
  const start: WorldProgress = { x: 1, y: 1, collected: ['memory-shard'], questComplete: false };

  it('stores the explorer current coordinates as a checkpoint', () => {
    const current = { ...start, x: 8, y: 4 };
    expect(setWorldCheckpoint(current).checkpoint).toEqual({ x: 8, y: 4 });
  });

  it('returns to a saved checkpoint without losing collected fragments or quest state', () => {
    const current: WorldProgress = { ...start, x: 9, y: 6, questComplete: true, checkpoint: { x: 3, y: 2 } };
    expect(returnToWorldCheckpoint(current, { x: 1, y: 1 })).toEqual({
      x: 3, y: 2, collected: ['memory-shard'], questComplete: true, checkpoint: { x: 3, y: 2 }
    });
  });

  it('uses the safe spawn checkpoint for a legacy save without checkpoint metadata', () => {
    expect(returnToWorldCheckpoint(start, { x: 1, y: 1 })).toMatchObject({ x: 1, y: 1 });
  });
});
