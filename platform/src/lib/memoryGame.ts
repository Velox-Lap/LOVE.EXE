export type MemoryCard = { id: string; pairId: string; glyph: string };

export const MEMORY_SYMBOLS = ['◆', '✦', '●', '▲', '♥', '✿'] as const;

export function createMemoryDeck(random: () => number = Math.random): MemoryCard[] {
  const cards = MEMORY_SYMBOLS.flatMap((glyph, index) => [
    { id: 'card-' + index + '-a', pairId: String(index), glyph },
    { id: 'card-' + index + '-b', pairId: String(index), glyph }
  ]);

  for (let index = cards.length - 1; index > 0; index -= 1) {
    const raw = random();
    const safe = Number.isFinite(raw) ? Math.min(0.999999999, Math.max(0, raw)) : 0;
    const swapIndex = Math.floor(safe * (index + 1));
    [cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]];
  }

  return cards;
}

export function isMatchingPair(first: MemoryCard | undefined, second: MemoryCard | undefined): boolean {
  return Boolean(first && second && first.id !== second.id && first.pairId === second.pairId);
}

export function allPairsFound(cards: MemoryCard[], matchedPairIds: string[]): boolean {
  const pairCount = new Set(cards.map((card) => card.pairId)).size;
  return pairCount > 0 && new Set(matchedPairIds).size === pairCount;
}
