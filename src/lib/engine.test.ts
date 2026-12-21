/**
 * The money engine, rule by rule. Numbers in the test names refer to the rules
 * agreed for the app (see README, "How the money engine works").
 */
import { describe, expect, it } from 'vitest';

import { computeBalances, pairwiseDebts, simplifyDebts } from './balances';
import { diffExpense, findDuplicate } from './changes';
import { inGroupCurrency } from './fx';
import { memberLedger } from './ledger';
import { convert, formatMoney, minorDigits, parseMoney, toDecimalString } from './money';
import { dueDates, occurrence } from './recurring';
import { checkPayment, netAcrossGroups } from './settle';
import { computeShares, expenseNet, expenseShares, validateExpenseMoney } from './split';
import type { Expense, GroupExpense } from './types';

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
const expense = (e: Partial<Expense> & Pick<Expense, 'amount' | 'payers' | 'split'>): Expense => ({
  id: 'x',
  description: 'x',
  ...e,
});
const groupExpense = (e: Partial<GroupExpense> & Pick<Expense, 'amount' | 'payers' | 'split'>): GroupExpense => ({
  id: 'e1',
  description: 'Dinner',
  groupId: 'g',
  date: '2026-12-20T19:00:00.000Z',
  createdBy: 'a',
  createdAt: '2026-12-20T19:05:00.000Z',
  ...e,
});

describe('splitting one expense', () => {
  it('1. the payer absorbs leftover cents', () => {
    const shares = expenseShares(
      expense({ amount: 10000, payers: { b: 10000 }, split: { type: 'equal', members: ['a', 'b', 'c'] } }),
    );
    expect(shares).toEqual({ a: 3333, b: 3334, c: 3333 });
  });

  it('1. with several payers, the one who paid most absorbs the leftover', () => {
    const shares = expenseShares(
      expense({ amount: 1000, payers: { a: 400, c: 600 }, split: { type: 'equal', members: ['a', 'b', 'c'] } }),
    );
    expect(shares).toEqual({ a: 333, b: 333, c: 334 });
  });

  it('1. if the payer is not in the split, leftovers fall to the largest remainder', () => {
    const shares = expenseShares(
      expense({ amount: 100, payers: { z: 100 }, split: { type: 'equal', members: ['a', 'b', 'c'] } }),
    );
    expect(sum(shares)).toBe(100);
    expect(shares.z).toBeUndefined();
  });

  it('2. the payer can pay for others without being in the split', () => {
    const net = expenseNet(
      expense({ amount: 9000, payers: { a: 9000 }, split: { type: 'equal', members: ['b', 'c'] } }),
    );
    expect(net).toEqual({ a: 9000, b: -4500, c: -4500 });
  });

  it('3. several people can pay one bill', () => {
    const net = expenseNet(
      expense({ amount: 30000, payers: { a: 20000, b: 10000 }, split: { type: 'equal', members: ['a', 'b', 'c'] } }),
    );
    expect(net).toEqual({ a: 10000, b: 0, c: -10000 });
  });

  it('3. covering a friend’s share clears what you owed them (Jack, Jane, Sam, Blake, Jill)', () => {
    // Before: Jack owes Jane 50, Sam owes Blake 30 (recorded as loans).
    const loans: Expense[] = [
      expense({ id: 'l1', amount: 5000, payers: { jane: 5000 }, split: { type: 'exact', amounts: { jack: 5000 } } }),
      expense({ id: 'l2', amount: 3000, payers: { blake: 3000 }, split: { type: 'exact', amounts: { sam: 3000 } } }),
    ];
    // A 300 bill shared by all five (60 each). Jack pays his 60 plus 50 of Jane's share,
    // Sam pays his 60 plus 30 of Blake's share, Jill pays the rest.
    const bill = expense({
      id: 'bill',
      amount: 30000,
      payers: { jack: 11000, sam: 9000, jill: 10000 },
      split: { type: 'equal', members: ['jack', 'jane', 'sam', 'blake', 'jill'] },
    });
    const balances = computeBalances([...loans, bill]);
    expect(balances).toEqual({ jack: 0, jane: -1000, sam: 0, blake: -3000, jill: 4000 });
    expect(simplifyDebts(balances)).toEqual([
      { from: 'blake', to: 'jill', amount: 3000 },
      { from: 'jane', to: 'jill', amount: 1000 },
    ]);
  });

  it('5. tax/tip split equally between everyone in the split', () => {
    const shares = expenseShares(
      expense({
        amount: 11000,
        payers: { a: 11000 },
        split: { type: 'exact', amounts: { a: 7000, b: 3000 } },
        charges: { amount: 1000, mode: 'equal' },
      }),
    );
    expect(shares).toEqual({ a: 7500, b: 3500 });
  });

  it('5. tax/tip split in proportion to each share', () => {
    const shares = expenseShares(
      expense({
        amount: 11000,
        payers: { a: 11000 },
        split: { type: 'exact', amounts: { a: 7000, b: 3000 } },
        charges: { amount: 1000, mode: 'proportional' },
      }),
    );
    expect(shares).toEqual({ a: 7700, b: 3300 });
  });

  it('18. every record needs at least one other person', () => {
    expect(() =>
      validateExpenseMoney(expense({ amount: 100, payers: { a: 100 }, split: { type: 'equal', members: ['a'] } })),
    ).toThrow(/at least one other person/);
    // Two people paying exactly their own halves also changes nothing for anyone.
    expect(() =>
      validateExpenseMoney(
        expense({ amount: 100, payers: { a: 50, b: 50 }, split: { type: 'equal', members: ['a', 'b'] } }),
      ),
    ).toThrow();
    // A direct loan is fine: one payer, one recipient.
    expect(() =>
      validateExpenseMoney(
        expense({ amount: 20000, payers: { a: 20000 }, split: { type: 'exact', amounts: { b: 20000 } } }),
      ),
    ).not.toThrow();
  });

  it('rejects paid amounts that do not add up to the total', () => {
    expect(() =>
      validateExpenseMoney(
        expense({ amount: 100, payers: { a: 60, b: 30 }, split: { type: 'equal', members: ['a', 'b'] } }),
      ),
    ).toThrow(/Paid amounts/);
  });

  it('keeps the classic split types working', () => {
    expect(computeShares(10000, { type: 'percent', percents: { a: 70, b: 30 } })).toEqual({ a: 7000, b: 3000 });
    expect(computeShares(900, { type: 'shares', shares: { a: 2, b: 1 } })).toEqual({ a: 600, b: 300 });
    expect(() => computeShares(500, { type: 'exact', amounts: { a: 200, b: 200 } })).toThrow();
    expect(() => computeShares(100, { type: 'percent', percents: { a: 50, b: 40 } })).toThrow();
  });
});

describe('settling up', () => {
  it('6. simplifies a chain of debts into fewer payments', () => {
    const expenses = [
      expense({ id: '1', amount: 1000, payers: { b: 1000 }, split: { type: 'exact', amounts: { a: 1000 } } }),
      expense({ id: '2', amount: 1000, payers: { c: 1000 }, split: { type: 'exact', amounts: { b: 1000 } } }),
    ];
    expect(simplifyDebts(computeBalances(expenses))).toEqual([{ from: 'a', to: 'c', amount: 1000 }]);
    // ...while the direct debts are still available for the log.
    expect(pairwiseDebts(expenses)).toEqual([
      { from: 'a', to: 'b', amount: 1000 },
      { from: 'b', to: 'c', amount: 1000 },
    ]);
  });

  it('7. partial payments reduce the balance', () => {
    const e = expense({ amount: 30000, payers: { a: 30000 }, split: { type: 'exact', amounts: { b: 30000 } } });
    expect(computeBalances([e], [{ from: 'b', to: 'a', amount: 10000 }])).toEqual({ a: 20000, b: -20000 });
  });

  it('8. paying more than owed is allowed but flagged', () => {
    const balances = { a: 30000, b: -30000 };
    expect(checkPayment(balances, { from: 'b', to: 'a', amount: 10000 })).toEqual({ ok: true });
    expect(checkPayment(balances, { from: 'b', to: 'a', amount: 35000 })).toEqual({
      ok: false,
      kind: 'overpay',
      excess: 5000,
      owed: 30000,
    });
  });

  it('9. nets payments between the same two people across groups, and says which groups', () => {
    const netted = netAcrossGroups([
      {
        groupId: 'trip',
        groupName: 'Trip',
        currency: 'AED',
        payments: [{ from: 't-omar', to: 't-me', amount: 20000 }],
        people: { 't-omar': 'omar', 't-me': 'me' },
      },
      {
        groupId: 'flat',
        groupName: 'Flat',
        currency: 'AED',
        payments: [{ from: 'f-me', to: 'f-omar', amount: 15000 }],
        people: { 'f-omar': 'omar', 'f-me': 'me' },
      },
      {
        groupId: 'eu',
        groupName: 'Paris',
        currency: 'EUR',
        payments: [{ from: 'p-me', to: 'p-omar', amount: 1000 }],
        people: { 'p-omar': 'omar', 'p-me': 'me' },
      },
    ]);
    expect(netted).toHaveLength(1); // the EUR group isn't mixed in
    expect(netted[0]).toMatchObject({ fromPerson: 'omar', toPerson: 'me', amount: 5000, currency: 'AED' });
    expect(netted[0].parts.map((p) => p.groupName)).toEqual(['Trip', 'Flat']);
  });

  it('9. placeholders are never netted across groups', () => {
    const netted = netAcrossGroups([
      {
        groupId: 'a',
        groupName: 'A',
        currency: 'AED',
        payments: [{ from: 'x', to: 'y', amount: 100 }],
        people: { x: undefined, y: 'me' },
      },
      {
        groupId: 'b',
        groupName: 'B',
        currency: 'AED',
        payments: [{ from: 'x2', to: 'y2', amount: 100 }],
        people: { x2: undefined, y2: 'me' },
      },
    ]);
    expect(netted).toEqual([]);
  });
});

describe('money and currency', () => {
  it('16. uses each currency’s standard decimals', () => {
    expect(minorDigits('AED')).toBe(2);
    expect(minorDigits('JPY')).toBe(0);
    expect(minorDigits('KWD')).toBe(3);
    expect(parseMoney('12.5', 'AED')).toBe(1250);
    expect(parseMoney('1.250', 'KWD')).toBe(1250);
    expect(parseMoney('1.2505', 'KWD')).toBeNull();
    expect(parseMoney('1500', 'JPY')).toBe(1500);
    expect(parseMoney('15.5', 'JPY')).toBeNull();
    expect(toDecimalString(1250, 'KWD')).toBe('1.250');
    expect(formatMoney(1250, 'KWD')).toContain('1.250');
    expect(formatMoney(1500, 'JPY')).toContain('1,500');
  });

  it('16. parses typed amounts', () => {
    expect(parseMoney('1,250.75')).toBe(125075);
    expect(parseMoney('.5')).toBe(50);
    for (const bad of ['', 'abc', '1.234', '-5', '1.2.3', '.']) expect(parseMoney(bad)).toBeNull();
  });

  it('15. converts at the rate stored with the expense, without losing a cent', () => {
    expect(convert(4000, 'EUR', 'AED', 4.02)).toBe(16080);
    expect(convert(1000, 'KWD', 'AED', 11.95)).toBe(1195); // 1.000 KWD = 11.95 AED
    expect(convert(10000, 'JPY', 'AED', 0.0245)).toBe(24500);

    const e = groupExpense({
      amount: 1001, // EUR 10.01
      currency: 'EUR',
      fxRate: 4.02,
      payers: { a: 501, b: 500 },
      split: { type: 'exact', amounts: { a: 333, b: 334, c: 334 } },
    });
    const g = inGroupCurrency(e, 'AED');
    expect(g.amount).toBe(4024);
    expect(sum(g.payers)).toBe(4024);
    expect(sum(expenseShares(g))).toBe(4024);
  });

  it('15. refuses a foreign-currency expense with no rate', () => {
    expect(() =>
      inGroupCurrency(
        groupExpense({
          amount: 100,
          currency: 'EUR',
          payers: { a: 100 },
          split: { type: 'equal', members: ['a', 'b'] },
        }),
        'AED',
      ),
    ).toThrow(/exchange rate/);
  });
});

describe('changes and duplicates', () => {
  const dinner = groupExpense({
    amount: 9000,
    payers: { a: 9000 },
    split: { type: 'equal', members: ['a', 'b', 'c'] },
  });

  it('14. lists what changed in an edit', () => {
    const edited = { ...dinner, amount: 12000, payers: { a: 12000 } };
    expect(diffExpense(dinner, edited).map((c) => c.field)).toEqual(['amount', 'payers']);
  });

  it('19. spots the same dinner logged twice', () => {
    const twin = { ...dinner, id: 'e2', createdBy: 'b', date: '2026-12-20T20:00:00.000Z', description: 'dinner!' };
    expect(findDuplicate(twin, [dinner])).toEqual({ expense: dinner, strength: 'exact' });
  });

  it('19. a similar one is only a possible duplicate', () => {
    const similar = { ...dinner, id: 'e3', description: 'Dinner at Zuma', payers: { b: 9000 } };
    expect(findDuplicate(similar, [dinner])?.strength).toBe('possible');
    const different = { ...dinner, id: 'e4', amount: 9100, payers: { a: 9100 } };
    expect(findDuplicate(different, [dinner])).toBeNull();
  });
});

describe('recurring expenses', () => {
  it('17. monthly on the 31st falls on the last day of short months', () => {
    const rent = { every: 'month' as const, start: '2026-01-31' };
    expect([0, 1, 2, 3].map((n) => occurrence(rent, n))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('17. lists only what is due since the last run', () => {
    const netflix = { every: 'month' as const, start: '2026-10-05' };
    expect(dueDates(netflix, '2026-12-21')).toEqual(['2026-10-05', '2026-11-05', '2026-12-05']);
    expect(dueDates(netflix, '2026-12-21', '2026-11-05')).toEqual(['2026-12-05']);
    expect(dueDates({ every: 'week', interval: 2, start: '2026-12-01', end: '2026-12-20' }, '2027-01-31')).toEqual([
      '2026-12-01',
      '2026-12-15',
    ]);
  });
});

describe('6. per-person log', () => {
  it('shows each calculation that touched them, with a running balance and why they pay whom', () => {
    const expenses = [
      groupExpense({
        id: 'e1',
        date: '2026-12-01T10:00:00Z',
        amount: 10000,
        payers: { a: 10000 },
        split: { type: 'equal', members: ['a', 'b', 'c'] },
      }),
      groupExpense({
        id: 'e2',
        date: '2026-12-02T10:00:00Z',
        amount: 3000,
        payers: { b: 3000 },
        split: { type: 'exact', amounts: { c: 3000 } },
      }),
    ];
    const settlements = [{ id: 's1', groupId: 'g', date: '2026-12-03T10:00:00Z', from: 'b', to: 'a', amount: 1000 }];
    const ledger = memberLedger('AED', expenses, settlements, 'a');

    expect(ledger.entries.map((e) => [e.kind, e.change, e.balance])).toEqual([
      ['expense', 6666, 6666],
      ['payment', -1000, 5666],
    ]);
    const first = ledger.entries[0];
    expect(first.kind === 'expense' && first.roundingAbsorbed).toBe(1);
    expect(ledger.balance).toBe(computeBalances(expenses, settlements).a);
    expect(ledger.simplified).toBe(true); // b's debt to a is paid by c on b's behalf
  });
});
