import { expenseNet } from './split';
import type { Cents, Expense, MemberId, Settlement } from './types';

export { formatMoney } from './money';

/**
 * Net balance per member. Positive = is owed money, negative = owes money.
 * Balances always sum to zero. All expenses must already be in one currency.
 */
export function computeBalances(expenses: Expense[], settlements: Settlement[] = []): Record<MemberId, Cents> {
  const balances: Record<MemberId, Cents> = {};
  const add = (id: MemberId, delta: Cents) => {
    balances[id] = (balances[id] ?? 0) + delta;
  };

  for (const expense of expenses) {
    for (const [id, delta] of Object.entries(expenseNet(expense))) add(id, delta);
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

/**
 * Who owes whom before simplifying, netted per pair. Within each expense, everyone who
 * ends up owing owes the people who ended up ahead, in proportion to how far ahead they are.
 * This is the "raw" picture the per-person log shows next to the simplified payments.
 */
export function pairwiseDebts(expenses: Expense[], settlements: Settlement[] = []): Settlement[] {
  const owed = new Map<string, number>(); // "from|to" -> amount from owes to
  const add = (from: MemberId, to: MemberId, amount: number) => {
    if (from === to || amount === 0) return;
    const key = `${from}|${to}`;
    owed.set(key, (owed.get(key) ?? 0) + amount);
  };

  for (const expense of expenses) {
    const net = expenseNet(expense);
    const creditors = Object.entries(net).filter(([, v]) => v > 0);
    const totalCredit = creditors.reduce((s, [, v]) => s + v, 0);
    for (const [debtor, v] of Object.entries(net)) {
      if (v >= 0) continue;
      // Split this debtor's debt across creditors; whole units, last creditor takes the rest.
      let left = -v;
      creditors.forEach(([creditor, credit], i) => {
        const part = i === creditors.length - 1 ? left : Math.round((-v * credit) / totalCredit);
        add(debtor, creditor, part);
        left -= part;
      });
    }
  }
  for (const s of settlements) add(s.to, s.from, s.amount); // paying reduces what `from` owes `to`

  // Net each pair to one direction.
  const result: Settlement[] = [];
  const seen = new Set<string>();
  for (const key of owed.keys()) {
    const [a, b] = key.split('|');
    const pair = [a, b].sort().join('|');
    if (seen.has(pair)) continue;
    seen.add(pair);
    const ab = (owed.get(`${a}|${b}`) ?? 0) - (owed.get(`${b}|${a}`) ?? 0);
    if (ab > 0) result.push({ from: a, to: b, amount: ab });
    else if (ab < 0) result.push({ from: b, to: a, amount: -ab });
  }
  return result.sort((x, y) => x.from.localeCompare(y.from) || x.to.localeCompare(y.to));
}
