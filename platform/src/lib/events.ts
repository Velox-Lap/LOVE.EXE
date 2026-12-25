import type { EventKind, EventRecurrence, PersonalEvent } from '../types';

export type EventOccurrence = { date: string; daysUntil: number };

const DATE_ONLY_PATTERN = /^\\d{4}-\\d{2}-\\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export function isValidDateOnly(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_ONLY_PATTERN.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function utcDayNumber(value: string): number {
  const [year, month, day] = value.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function occurrenceInYear(monthDay: string, year: number): string {
  const [month, originalDay] = monthDay.split('-').map(Number);
  const day = month === 2 && originalDay === 29 && !isLeapYear(year) ? 28 : originalDay;
  return year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

export function getNextOccurrence(event: Pick<PersonalEvent, 'date' | 'recurrence'>, today = new Date()): EventOccurrence | null {
  if (!isValidDateOnly(event.date) || (event.recurrence !== 'once' && event.recurrence !== 'yearly')) return null;
  const todayKey = dateKey(today);
  if (event.recurrence === 'once') {
    if (event.date < todayKey) return null;
    return { date: event.date, daysUntil: utcDayNumber(event.date) - utcDayNumber(todayKey) };
  }
  const monthDay = event.date.slice(5);
  let next = occurrenceInYear(monthDay, today.getFullYear());
  if (next < todayKey) next = occurrenceInYear(monthDay, today.getFullYear() + 1);
  return { date: next, daysUntil: utcDayNumber(next) - utcDayNumber(todayKey) };
}

export function sortEventsByNextOccurrence(events: PersonalEvent[], today = new Date()): Array<{ event: PersonalEvent; next: EventOccurrence | null }> {
  return events
    .map((event) => ({ event, next: getNextOccurrence(event, today) }))
    .sort((a, b) => {
      if (!a.next && !b.next) return a.event.date.localeCompare(b.event.date);
      if (!a.next) return 1;
      if (!b.next) return -1;
      return a.next.daysUntil - b.next.daysUntil || a.event.title.localeCompare(b.event.title);
    });
}

export function isValidEventKind(value: unknown): value is EventKind {
  return value === 'birthday' || value === 'anniversary' || value === 'milestone' || value === 'custom';
}

export function isValidEventRecurrence(value: unknown): value is EventRecurrence {
  return value === 'once' || value === 'yearly';
}
