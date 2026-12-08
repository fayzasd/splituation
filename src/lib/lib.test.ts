import { describe, expect, it } from 'vitest';
import { computeBalances, simplifyDebts } from './balances';
import { computeShares } from './split';
import type { Expense } from './types';

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

describe('computeShares', () => {
  it('splits equally and gives leftover cents out so the total is exact', () => {
    const shares = computeShares(1000, { type: 'equal', members: ['a', 'b', 'c'] });
    expect(sum(shares)).toBe(1000);
    expect(Object.values(shares).sort()).toEqual([333, 333, 334]);
  });

  it('splits by percentage', () => {
    const shares = computeShares(10000, { type: 'percent', percents: { a: 70, b: 30 } });
    expect(shares).toEqual({ a: 7000, b: 3000 });
  });

  it('splits by shares', () => {
    const shares = computeShares(900, { type: 'shares', shares: { a: 2, b: 1 } });
    expect(shares).toEqual({ a: 600, b: 300 });
  });

  it('accepts exact amounts only if they add up', () => {
    expect(computeShares(500, { type: 'exact', amounts: { a: 200, b: 300 } })).toEqual({ a: 200, b: 300 });
    expect(() => computeShares(500, { type: 'exact', amounts: { a: 200, b: 200 } })).toThrow();
  });

  it('rejects percentages that do not add up to 100', () => {
    expect(() => computeShares(100, { type: 'percent', percents: { a: 50, b: 40 } })).toThrow();
  });

  it('rejects fractional cents', () => {
    expect(() => computeShares(10.5, { type: 'equal', members: ['a'] })).toThrow();
  });
});

describe('computeBalances', () => {
  const dinner: Expense = {
    id: '1',
    description: 'Dinner',
    amount: 9000,
    paidBy: 'a',
    split: { type: 'equal', members: ['a', 'b', 'c'] },
  };

  it('credits the payer and debits everyone who shared', () => {
    expect(computeBalances([dinner])).toEqual({ a: 6000, b: -3000, c: -3000 });
  });

  it('always sums to zero', () => {
    const odd: Expense = { ...dinner, id: '2', amount: 1001 };
    expect(sum(computeBalances([dinner, odd]))).toBe(0);
  });

  it('applies recorded settlements', () => {
    const balances = computeBalances([dinner], [{ from: 'b', to: 'a', amount: 3000 }]);
    expect(balances).toEqual({ a: 3000, b: 0, c: -3000 });
  });
});

describe('simplifyDebts', () => {
  it('uses fewer payments than the raw debts', () => {
    // a owes b 10, b owes c 10 -> a pays c 10 directly.
    const expenses: Expense[] = [
      { id: '1', description: 'x', amount: 1000, paidBy: 'b', split: { type: 'exact', amounts: { a: 1000 } } },
      { id: '2', description: 'y', amount: 1000, paidBy: 'c', split: { type: 'exact', amounts: { b: 1000 } } },
    ];
    expect(simplifyDebts(computeBalances(expenses))).toEqual([{ from: 'a', to: 'c', amount: 1000 }]);
  });

  it('settles everyone to zero in at most members-1 payments', () => {
    const balances = { a: 5000, b: -1500, c: -2500, d: -1000 };
    const payments = simplifyDebts(balances);
    expect(payments.length).toBeLessThanOrEqual(3);

    const after = { ...balances };
    for (const p of payments) {
      after[p.from as keyof typeof after] += p.amount;
      after[p.to as keyof typeof after] -= p.amount;
    }
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });

  it('returns nothing when everyone is settled', () => {
    expect(simplifyDebts({ a: 0, b: 0 })).toEqual([]);
  });
});
