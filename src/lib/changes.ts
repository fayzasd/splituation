import { splitMembers } from './split';
import type { Cents, GroupExpense, MemberId } from './types';

export interface FieldChange {
  field: 'description' | 'amount' | 'payers' | 'split' | 'charges' | 'date' | 'currency' | 'fxRate';
  before: unknown;
  after: unknown;
}

const FIELDS: FieldChange['field'][] = [
  'description',
  'amount',
  'payers',
  'split',
  'charges',
  'date',
  'currency',
  'fxRate',
];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Which fields of an expense changed in an edit. */
export function diffExpense(before: GroupExpense, after: GroupExpense): FieldChange[] {
  return FIELDS.filter((f) => !same(before[f], after[f])).map((field) => ({
    field,
    before: before[field],
    after: after[field],
  }));
}

/** Per-person change in balance between two versions of the group's balances. Only non-zero changes. */
export function balanceImpact(
  before: Record<MemberId, Cents>,
  after: Record<MemberId, Cents>,
): Record<MemberId, { before: Cents; after: Cents }> {
  const ids = new Set([...Object.keys(before), ...Object.keys(after)]);
  const impact: Record<MemberId, { before: Cents; after: Cents }> = {};
  for (const id of ids) {
    const b = before[id] ?? 0;
    const a = after[id] ?? 0;
    if (a !== b) impact[id] = { before: b, after: a };
  }
  return impact;
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim();

const sameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10);
const withinHours = (a: string, b: string, hours: number) =>
  Math.abs(new Date(a).getTime() - new Date(b).getTime()) <= hours * 3_600_000;

export type DuplicateMatch = { expense: GroupExpense; strength: 'exact' | 'possible' };

/**
 * Look for an expense that's probably the same one logged twice (for example by two
 * people while offline).
 * - exact: same amount, currency, payers, people and day, and the same description. Safe to merge automatically.
 * - possible: same amount and currency within a day, and similar description or same payers. Ask first.
 */
export function findDuplicate(candidate: GroupExpense, existing: GroupExpense[]): DuplicateMatch | null {
  let possible: GroupExpense | null = null;
  for (const e of existing) {
    if (e.id === candidate.id || e.groupId !== candidate.groupId) continue;
    if (e.amount !== candidate.amount || (e.currency ?? '') !== (candidate.currency ?? '')) continue;
    if (!withinHours(e.date, candidate.date, 24)) continue;

    const descA = normalize(e.description);
    const descB = normalize(candidate.description);
    const similarDesc =
      descA === descB || (descA.length > 2 && descB.length > 2 && (descA.includes(descB) || descB.includes(descA)));
    const samePayers = same(e.payers, candidate.payers);
    const samePeople = same([...splitMembers(e.split)].sort(), [...splitMembers(candidate.split)].sort());

    if (descA === descB && samePayers && samePeople && sameDay(e.date, candidate.date)) {
      return { expense: e, strength: 'exact' };
    }
    if (!possible && (similarDesc || samePayers)) possible = e;
  }
  return possible ? { expense: possible, strength: 'possible' } : null;
}
