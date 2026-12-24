import { describe, expect, it } from 'vitest';
import { isAuthBurstSignal, matchesSequence } from './gameLogic';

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
