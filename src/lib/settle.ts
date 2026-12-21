import type { Cents, MemberId, Settlement } from './types';

export type PaymentCheck =
  | { ok: true }
  | { ok: false; kind: 'overpay'; /** How much more than needed. */ excess: Cents; owed: Cents };

/**
 * Check a payment before recording it. Paying part of a debt is fine. Paying more than
 * `from` owes (or more than `to` is owed) is allowed, since the money may already have
 * changed hands, but the app should warn: the extra flips into a debt the other way.
 */
export function checkPayment(balances: Record<MemberId, Cents>, payment: Settlement): PaymentCheck {
  const fromOwes = Math.max(0, -(balances[payment.from] ?? 0));
  const toIsOwed = Math.max(0, balances[payment.to] ?? 0);
  const owed = Math.min(fromOwes, toIsOwed);
  return payment.amount > owed ? { ok: false, kind: 'overpay', excess: payment.amount - owed, owed } : { ok: true };
}

/** One group's suggested payments, with members mapped to app accounts. */
export interface GroupPayments {
  groupId: string;
  groupName: string;
  currency: string;
  payments: Settlement[];
  /** memberId -> personId. Placeholders (no account) are left out and never netted. */
  people: Record<MemberId, string | undefined>;
}

export interface NettedPayment {
  fromPerson: string;
  toPerson: string;
  amount: Cents;
  currency: string;
  /**
   * The group payments combined into this one, for the log. Each keeps its own direction.
   * Recording the netted payment records every part in its own group, so each group's
   * books stay right. An amount of 0 means the groups cancel out: nobody pays anything.
   */
  parts: { groupId: string; groupName: string; from: MemberId; to: MemberId; amount: Cents }[];
}

/**
 * Net suggested payments between the same two people across groups, so they make one
 * payment instead of several. Only same-currency groups are combined.
 */
export function netAcrossGroups(groups: GroupPayments[]): NettedPayment[] {
  type Bucket = { a: string; b: string; currency: string; total: number; parts: NettedPayment['parts'] };
  const buckets = new Map<string, Bucket>();

  for (const g of groups) {
    for (const p of g.payments) {
      const fromPerson = g.people[p.from];
      const toPerson = g.people[p.to];
      if (!fromPerson || !toPerson) continue;
      const [a, b] = [fromPerson, toPerson].sort();
      const key = `${a}|${b}|${g.currency}`;
      const bucket = buckets.get(key) ?? { a, b, currency: g.currency, total: 0, parts: [] };
      const sign = fromPerson === a ? 1 : -1; // positive total = a pays b
      bucket.total += sign * p.amount;
      bucket.parts.push({ groupId: g.groupId, groupName: g.groupName, from: p.from, to: p.to, amount: p.amount });
      buckets.set(key, bucket);
    }
  }

  const result: NettedPayment[] = [];
  for (const bucket of buckets.values()) {
    if (bucket.parts.length < 2) continue; // nothing to combine
    const [fromPerson, toPerson] = bucket.total >= 0 ? [bucket.a, bucket.b] : [bucket.b, bucket.a];
    result.push({
      fromPerson,
      toPerson,
      amount: Math.abs(bucket.total),
      currency: bucket.currency,
      parts: bucket.parts,
    });
  }
  return result;
}
