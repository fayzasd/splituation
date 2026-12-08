import { computeShares } from './split';
import type { Cents, Expense, MemberId, Settlement } from './types';

/**
 * Net balance per member. Positive = is owed money, negative = owes money.
 * Balances always sum to zero.
 */
export function computeBalances(expenses: Expense[], settlements: Settlement[] = []): Record<MemberId, Cents> {
  const balances: Record<MemberId, Cents> = {};
  const add = (id: MemberId, delta: Cents) => {
    balances[id] = (balances[id] ?? 0) + delta;
  };

  for (const expense of expenses) {
    add(expense.paidBy, expense.amount);
    const shares = computeShares(expense.amount, expense.split);
    for (const [id, owed] of Object.entries(shares)) add(id, -owed);
  }

  // A recorded payment moves money from the payer to the receiver.
  for (const s of settlements) {
    add(s.from, s.amount);
    add(s.to, -s.amount);
  }

  return balances;
}

/**
 * Turn net balances into a short list of payments that settles everyone.
 * Greedy: repeatedly match the largest debtor with the largest creditor.
 * This uses at most (members - 1) payments.
 */
export function simplifyDebts(balances: Record<MemberId, Cents>): Settlement[] {
  const debtors = Object.entries(balances)
    .filter(([, b]) => b < 0)
    .map(([id, b]) => ({ id, amount: -b }));
  const creditors = Object.entries(balances)
    .filter(([, b]) => b > 0)
    .map(([id, b]) => ({ id, amount: b }));

  const byAmountThenId = (a: { id: string; amount: number }, b: { id: string; amount: number }) =>
    b.amount - a.amount || a.id.localeCompare(b.id);

  const payments: Settlement[] = [];
  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort(byAmountThenId);
    creditors.sort(byAmountThenId);
    const debtor = debtors[0];
    const creditor = creditors[0];
    const amount = Math.min(debtor.amount, creditor.amount);

    payments.push({ from: debtor.id, to: creditor.id, amount });
    debtor.amount -= amount;
    creditor.amount -= amount;
    if (debtor.amount === 0) debtors.shift();
    if (creditor.amount === 0) creditors.shift();
  }
  return payments;
}

export function formatMoney(cents: Cents, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}
