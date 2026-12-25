import { describe, expect, it } from 'vitest';
import { allPairsFound, createMemoryDeck, isMatchingPair } from './memoryGame';

describe('Memory Match game logic', () => {
  it('creates twelve cards with six unique pairs', () => {
    const deck = createMemoryDeck(() => 0.25);
    expect(deck).toHaveLength(12);
    expect(new Set(deck.map((card) => card.id)).size).toBe(12);
    expect(new Set(deck.map((card) => card.pairId)).size).toBe(6);
    for (const pairId of new Set(deck.map((card) => card.pairId))) {
      expect(deck.filter((card) => card.pairId === pairId)).toHaveLength(2);
    }
  });

  it('keeps every pair intact after shuffling', () => {
    const deck = createMemoryDeck(() => 0.73);
    for (const pairId of new Set(deck.map((card) => card.pairId))) {
      const [first, second] = deck.filter((card) => card.pairId === pairId);
      expect(isMatchingPair(first, second)).toBe(true);
    }
  });

  it('does not count a card as a match with itself or a different pair', () => {
    const deck = createMemoryDeck(() => 0.4);
    expect(isMatchingPair(deck[0], deck[0])).toBe(false);
    expect(isMatchingPair(deck[0], deck.find((card) => card.pairId !== deck[0].pairId))).toBe(false);
    expect(isMatchingPair(undefined, deck[0])).toBe(false);
  });

  it('reports completion only after each unique pair is matched', () => {
    const deck = createMemoryDeck(() => 0.1);
    const pairs = [...new Set(deck.map((card) => card.pairId))];
    expect(allPairsFound(deck, pairs.slice(0, -1))).toBe(false);
    expect(allPairsFound(deck, pairs)).toBe(true);
    expect(allPairsFound([], [])).toBe(false);
  });

  it('clamps invalid random values safely', () => {
    const deck = createMemoryDeck(() => Number.NaN);
    expect(deck).toHaveLength(12);
    expect(new Set(deck.map((card) => card.id)).size).toBe(12);
  });
});
