import { computeBalances, pairwiseDebts, simplifyDebts } from './balances';
import { inGroupCurrency } from './fx';
import { expenseShares, mainPayer, splitMembers } from './split';
import type { Cents, Expense, GroupExpense, GroupSettlement, MemberId, Settlement } from './types';

/** A person's share before rounding (to 1/1000 of a minor unit), found by working at 1000x scale. */
function exactShare(e: Expense, memberId: MemberId): number {
  const k = 1000;
  const scale = (r: Record<MemberId, number>) => Object.fromEntries(Object.entries(r).map(([id, v]) => [id, v * k]));
  const scaled: Expense = {
    ...e,
    amount: e.amount * k,
    payers: scale(e.payers),
    split: e.split.type === 'exact' ? { type: 'exact', amounts: scale(e.split.amounts) } : e.split,
    charges: e.charges ? { ...e.charges, amount: e.charges.amount * k } : undefined,
  };
  return (expenseShares(scaled, { payerAbsorbsRounding: false })[memberId] ?? 0) / k;
}

/** One line in a person's log: how a single expense or payment changed their balance. */
export type LedgerEntry =
  | {
      kind: 'expense';
      id: string;
      date: string;
      description: string;
      loan: boolean;
      /** What they paid toward it (group currency). */
      paid: Cents;
      /** Their share of it (group currency), charges included. */
      share: Cents;
      /** paid - share. */
      change: Cents;
      /** Their balance after this line. */
      balance: Cents;
      splitType: string;
      peopleInSplit: number;
      payerCount: number;
      /** Their part of tax/service/tip, if any. */
      chargesShare?: Cents;
      chargesMode?: 'equal' | 'proportional';
      /** Extra minor units they took on from rounding, as the payer. */
      roundingAbsorbed?: Cents;
      /** Set when the bill was in another currency. */
      fx?: { currency: string; amount: Cents; rate: number };
      fullSplit?: boolean;
    }
  | {
      kind: 'payment';
      id: string;
      date: string;
      direction: 'paid' | 'received';
      other: MemberId;
      amount: Cents;
      change: Cents;
      balance: Cents;
      nettedId?: string;
    };

export interface Ledger {
  memberId: MemberId;
  entries: LedgerEntry[];
  balance: Cents;
  /** Who they owe / who owes them before simplifying, per person. */
  direct: Settlement[];
  /** The payments the app suggests, involving them. */
  suggested: Settlement[];
  /** True when the suggested payments differ from the direct debts (someone pays on another's behalf). */
  simplified: boolean;
}

/**
 * Every calculation in a group that touches one person, oldest first, with a running balance,
 * plus the direct debts and the simplified payments, so they can see why they pay whom.
 */
export function memberLedger(
  groupCurrency: string,
  expenses: GroupExpense[],
  settlements: GroupSettlement[],
  memberId: MemberId,
): Ledger {
  type Item = { date: string; order: string; entry: (balance: Cents) => LedgerEntry | null };
  const items: Item[] = [];
  const converted = expenses.map((e) => inGroupCurrency(e, groupCurrency));

  expenses.forEach((original, i) => {
    const e = converted[i];
    items.push({
      date: original.date,
      order: original.createdAt ?? original.id,
      entry: (before) => {
        const shares = expenseShares(e);
        const paid = e.payers[memberId] ?? 0;
        const share = shares[memberId] ?? 0;
        if (paid === 0 && share === 0) return null;

        let chargesShare: Cents | undefined;
        if (e.charges?.amount) {
          const withoutCharges = expenseShares({ ...e, amount: e.amount - e.charges.amount, charges: undefined });
          chargesShare = share - (withoutCharges[memberId] ?? 0);
        }
        const rounding = mainPayer(e.payers) === memberId ? share - Math.floor(exactShare(e, memberId)) : 0;
        const change = paid - share;

        return {
          kind: 'expense',
          id: original.id,
          date: original.date,
          description: original.description,
          loan: original.kind === 'loan',
          paid,
          share,
          change,
          balance: before + change,
          splitType: e.split.type,
          peopleInSplit: splitMembers(e.split).length,
          payerCount: Object.values(e.payers).filter((p) => p > 0).length,
          chargesShare,
          chargesMode: e.charges?.mode,
          roundingAbsorbed: rounding > 0 ? rounding : undefined,
          fx:
            original.currency && original.currency !== groupCurrency
              ? { currency: original.currency, amount: original.amount, rate: original.fxRate ?? 0 }
              : undefined,
          fullSplit: original.fullSplit,
        };
      },
    });
  });

  for (const s of settlements) {
    if (s.from !== memberId && s.to !== memberId) continue;
    items.push({
      date: s.date,
      order: s.id,
      entry: (before) => {
        const paid = s.from === memberId;
        const change = paid ? s.amount : -s.amount;
        return {
          kind: 'payment',
          id: s.id,
          date: s.date,
          direction: paid ? 'paid' : 'received',
          other: paid ? s.to : s.from,
          amount: s.amount,
          change,
          balance: before + change,
          nettedId: s.nettedId,
        };
      },
    });
  }

  items.sort((a, b) => a.date.localeCompare(b.date) || a.order.localeCompare(b.order));
  const entries: LedgerEntry[] = [];
  let balance = 0;
  for (const item of items) {
    const entry = item.entry(balance);
    if (!entry) continue;
    entries.push(entry);
    balance = entry.balance;
  }

  const involves = (p: Settlement) => p.from === memberId || p.to === memberId;
  const direct = pairwiseDebts(converted, settlements).filter(involves);
  const suggested = simplifyDebts(computeBalances(converted, settlements)).filter(involves);
  const key = (list: Settlement[]) =>
    JSON.stringify([...list].sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)));

  return { memberId, entries, balance, direct, suggested, simplified: key(direct) !== key(suggested) };
}
