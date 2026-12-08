import { computeShares } from './split';
import type { Cents, MemberId, Split } from './types';

export type SplitType = Split['type'];

/**
 * Parse what a person typed into a money field ("12", "12.5", "1,250.75") into cents.
 * Returns null for anything that is not a positive amount with at most two decimals.
 */
export function parseMoney(input: string): Cents | null {
  const cleaned = input.replace(/[,\s]/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned) && !/^\.\d{1,2}$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const cents = Number(whole || '0') * 100 + Number(frac.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Parse a non-negative number for percent or share fields. Empty means 0. */
function parseNumber(input: string): number | null {
  const cleaned = input.trim();
  if (cleaned === '') return 0;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export interface SplitInput {
  type: SplitType;
  amount: Cents;
  /** Members ticked for an equal split. */
  included: MemberId[];
  /** Raw text per member, used for exact, percent and shares splits. */
  values: Record<MemberId, string>;
}

export type SplitResult = { ok: true; split: Split } | { ok: false; error: string };

/** Turn the form's raw fields into a `Split`, or a message the form can show. */
export function buildSplit({ type, amount, included, values }: SplitInput): SplitResult {
  let split: Split;

  if (type === 'equal') {
    if (included.length === 0) return { ok: false, error: 'Pick at least one person to split with.' };
    split = { type: 'equal', members: included };
  } else if (type === 'exact') {
    const amounts: Record<MemberId, Cents> = {};
    for (const [id, raw] of Object.entries(values)) {
      if (raw.trim() === '') continue;
      const cents = parseMoney(raw);
      if (cents === null) return { ok: false, error: `"${raw}" is not a valid amount.` };
      if (cents > 0) amounts[id] = cents;
    }
    const total = Object.values(amounts).reduce((a, b) => a + b, 0);
    if (total !== amount) {
      const diff = amount - total;
      return {
        ok: false,
        error:
          diff > 0 ? `${(diff / 100).toFixed(2)} still to assign.` : `${(-diff / 100).toFixed(2)} too much assigned.`,
      };
    }
    split = { type: 'exact', amounts };
  } else {
    const weights: Record<MemberId, number> = {};
    for (const [id, raw] of Object.entries(values)) {
      const n = parseNumber(raw);
      if (n === null) return { ok: false, error: `"${raw}" is not a valid number.` };
      if (n > 0) weights[id] = n;
    }
    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    if (type === 'percent') {
      if (Math.abs(total - 100) > 1e-9) return { ok: false, error: `Percentages add up to ${total}, not 100.` };
      split = { type: 'percent', percents: weights };
    } else {
      if (total <= 0) return { ok: false, error: 'Give at least one person a share.' };
      split = { type: 'shares', shares: weights };
    }
  }

  // Final guard: the core split logic must accept it too.
  try {
    computeShares(amount, split);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid split.' };
  }
  return { ok: true, split };
}
