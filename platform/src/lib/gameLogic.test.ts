import { describe, expect, it } from 'vitest';
import { createSequence, isAuthBurstSignal, matchesSequence, sequenceLengthForDifficulty } from './gameLogic';

describe('Arcade Lab evaluation', () => {
  it('matches an exact sequence only', () => {
    expect(matchesSequence('12341', [1,2,3,4,1])).toBe(true);
    expect(matchesSequence('1234', [1,2,3,4,1])).toBe(false);
    expect(matchesSequence('12342', [1,2,3,4,1])).toBe(false);
    expect(matchesSequence('12341', [])).toBe(false);
  });

  it('recognizes only the expected synthetic anomaly choice', () => {
    expect(isAuthBurstSignal('auth-burst')).toBe(true);
    expect(isAuthBurstSignal('backup')).toBe(false);
    expect(isAuthBurstSignal('dns')).toBe(false);
    expect(isAuthBurstSignal('time')).toBe(false);
  });
});

describe('Signal Sequence difficulty', () => {
  it('maps easy, normal and hard modes to increasing sequence lengths', () => {
    expect(sequenceLengthForDifficulty('easy')).toBe(4);
    expect(sequenceLengthForDifficulty('normal')).toBe(5);
    expect(sequenceLengthForDifficulty('hard')).toBe(7);
  });

  it('generates a sequence of the requested length using the four keypad digits', () => {
    expect(createSequence(7, () => 0.5)).toEqual([3, 3, 3, 3, 3, 3, 3]);
  });

  it('clamps non-finite random sources and rejects unsafe sequence lengths', () => {
    expect(createSequence(4, () => Number.NaN)).toEqual([1, 1, 1, 1]);
    expect(() => createSequence(0)).toThrow(RangeError);
    expect(() => createSequence(33)).toThrow(RangeError);
  });
});
