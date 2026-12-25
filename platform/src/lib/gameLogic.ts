export function matchesSequence(input: string, target: number[]): boolean {
  return target.length > 0 && input === target.join('');
}

export function isAuthBurstSignal(choice: string): boolean {
  return choice === 'auth-burst';
}

export type SequenceDifficulty = 'easy' | 'normal' | 'hard';

export function sequenceLengthForDifficulty(difficulty: SequenceDifficulty): number {
  switch (difficulty) {
    case 'easy': return 4;
    case 'normal': return 5;
    case 'hard': return 7;
  }
}

export function createSequence(length: number, random: () => number = Math.random): number[] {
  if (!Number.isInteger(length) || length < 1 || length > 32) {
    throw new RangeError('Sequence length must be an integer from 1 to 32.');
  }
  return Array.from({ length }, () => {
    const value = random();
    const safe = Number.isFinite(value) ? Math.min(0.999999999, Math.max(0, value)) : 0;
    return Math.floor(safe * 4) + 1;
  });
}
