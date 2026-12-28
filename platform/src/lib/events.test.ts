import { describe, expect, it } from 'vitest';
import { getNextOccurrence, isValidDateOnly, sortEventsByNextOccurrence } from './events';
import type { PersonalEvent } from '../types';

function event(date: string, recurrence: 'once' | 'yearly' = 'yearly'): PersonalEvent {
  return {
    id: 'event-' + date,
    profileId: 'profile-1',
    title: 'Test event',
    kind: 'custom',
    date,
    recurrence,
    reminderEnabled: true,
    createdAt: '2026-12-25T00:00:00.000Z',
    updatedAt: '2026-12-25T00:00:00.000Z'
  };
}

describe('event date engine', () => {
  it('validates date-only values without accepting impossible calendar dates', () => {
    expect(isValidDateOnly('2028-02-29')).toBe(true);
    expect(isValidDateOnly('2027-02-29')).toBe(false);
    expect(isValidDateOnly('2027-13-01')).toBe(false);
    expect(isValidDateOnly('2027-2-01')).toBe(false);
    expect(isValidDateOnly('not-a-date')).toBe(false);
  });

  it('returns the exact number of days until a one-time event', () => {
    expect(getNextOccurrence(event('2027-01-01', 'once'), new Date(2026, 11, 25)))
      .toEqual({ date: '2027-01-01', daysUntil: 7 });
  });

  it('returns today as a zero-day occurrence', () => {
    expect(getNextOccurrence(event('2026-12-25', 'once'), new Date(2026, 11, 25)))
      .toEqual({ date: '2026-12-25', daysUntil: 0 });
  });

  it('marks expired one-time events as complete', () => {
    expect(getNextOccurrence(event('2026-12-24', 'once'), new Date(2026, 11, 25))).toBeNull();
  });

  it('moves an annual event to its next calendar year after its date has passed', () => {
    expect(getNextOccurrence(event('2026-12-20'), new Date(2026, 11, 25)))
      .toEqual({ date: '2027-12-20', daysUntil: 360 });
  });

  it('uses February 28 for a February 29 annual event in a non-leap year', () => {
    expect(getNextOccurrence(event('2024-02-29'), new Date(2025, 0, 1)))
      .toEqual({ date: '2025-02-28', daysUntil: 58 });
  });

  it('sorts upcoming events before expired one-time records', () => {
    const schedule = sortEventsByNextOccurrence([
      event('2026-12-20', 'once'),
      event('2027-01-01', 'once'),
      event('2026-12-25', 'once')
    ], new Date(2026, 11, 25));
    expect(schedule.map((item) => item.next?.date ?? 'expired'))
      .toEqual(['2026-12-25', '2027-01-01', 'expired']);
  });
});
