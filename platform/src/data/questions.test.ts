import { describe, expect, it } from 'vitest';
import { QUESTION_BANK, QUESTION_CATEGORIES } from './questions';

describe('LOVE.EXE question bank', () => {
  it('contains 200 uniquely identified prompts', () => {
    expect(QUESTION_BANK).toHaveLength(200);
    expect(new Set(QUESTION_BANK.map((question) => question.id)).size).toBe(200);
  });

  it('uses only the ten supported categories', () => {
    expect(new Set(QUESTION_BANK.map((question) => question.category))).toEqual(new Set(QUESTION_CATEGORIES));
    expect(QUESTION_CATEGORIES).toHaveLength(10);
  });

  it('provides supported response types and valid options', () => {
    const allowed = new Set(['text', 'single_choice', 'multi_choice', 'image_choice', 'scale', 'ranking']);
    for (const question of QUESTION_BANK) {
      expect(allowed.has(question.type)).toBe(true);
      if (['single_choice', 'multi_choice', 'image_choice', 'ranking'].includes(question.type)) {
        expect((question.options?.length ?? 0)).toBeGreaterThan(1);
      }
      if (question.type === 'scale') {
        expect(question.min).toBeDefined();
        expect(question.max).toBeDefined();
        expect(question.max).toBeGreaterThan(question.min!);
      }
    }
  });

  it('does not duplicate prompt text', () => {
    expect(new Set(QUESTION_BANK.map((question) => question.prompt)).size).toBe(QUESTION_BANK.length);
  });
});
