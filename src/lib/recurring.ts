/** Recurring expenses (rent, subscriptions): which dates are due. Dates are YYYY-MM-DD, in UTC. */

export interface Repeat {
  every: 'week' | 'month' | 'year';
  /** Every N weeks/months/years. Default 1. */
  interval?: number;
  /** First date it happens. */
  start: string;
  /** Last date it may happen (inclusive). */
  end?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const toDate = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`);
const toString = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/** The n-th occurrence (0 = start). Monthly on the 31st falls on the last day of shorter months. */
export function occurrence(repeat: Repeat, n: number): string {
  const start = toDate(repeat.start);
  const step = (repeat.interval ?? 1) * n;
  if (repeat.every === 'week') return toString(new Date(start.getTime() + step * 7 * 86_400_000));
  const months = repeat.every === 'month' ? step : step * 12;
  const total = start.getUTCMonth() + months;
  const year = start.getUTCFullYear() + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(start.getUTCDate(), daysInMonth(year, month));
  return toString(new Date(Date.UTC(year, month, day)));
}

/**
 * Dates due after `lastDone` (exclusive) up to `today` (inclusive). Pass no `lastDone`
 * for a new rule. Capped so a rule left alone for years can't flood the group.
 */
export function dueDates(repeat: Repeat, today: string, lastDone?: string, cap = 60): string[] {
  const due: string[] = [];
  for (let n = 0; due.length < cap; n++) {
    const date = occurrence(repeat, n);
    if (date > today.slice(0, 10) || (repeat.end && date > repeat.end)) break;
    if (!lastDone || date > lastDone.slice(0, 10)) due.push(date);
  }
  return due;
}
