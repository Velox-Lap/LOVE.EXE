import { describe, expect, it } from 'vitest';
import { stepWorld } from './worldLogic';
import type { WorldProgress } from '../types';

const map = {
  width: 4,
  height: 3,
  blocked: new Set(['1,0']),
  items: [
    { id: 'a', x: 2, y: 1, label: 'Alpha' },
    { id: 'b', x: 3, y: 2, label: 'Beta' }
  ]
};
const start: WorldProgress = { x: 0, y: 0, collected: [], questComplete: false };

describe('Pixel World movement', () => {
  it('blocks movement outside the map and into obstacles', () => {
    expect(stepWorld(start, -1, 0, map).progress).toBe(start);
    expect(stepWorld(start, 0, -1, map).progress).toBe(start);
    expect(stepWorld(start, 1, 0, map).progress).toBe(start);
  });

  it('moves the player into a valid tile', () => {
    expect(stepWorld(start, 0, 1, map).progress).toMatchObject({ x: 0, y: 1, collected: [], questComplete: false });
  });

  it('collects each fragment once', () => {
    const first = stepWorld({ ...start, x: 1, y: 1 }, 1, 0, map);
    expect(first.collectedItem?.id).toBe('a');
    expect(first.progress.collected).toEqual(['a']);
    const revisit = stepWorld(first.progress, 0, 0, map);
    expect(revisit.collectedItem).toBeNull();
    expect(revisit.progress.collected).toEqual(['a']);
  });

  it('marks the quest complete after all fragments are collected', () => {
    const one: WorldProgress = { x: 2, y: 1, collected: ['a'], questComplete: false };
    const result = stepWorld(one, 1, 1, map);
    expect(result.progress.collected).toEqual(['a', 'b']);
    expect(result.progress.questComplete).toBe(true);
  });
});
