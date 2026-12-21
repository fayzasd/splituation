import { convert } from './money';
import { allocate, mainPayer } from './split';
import type { Expense, GroupExpense } from './types';

/**
 * The expense's money in the group's currency, using the rate stored with the expense
 * (the rate on the day of the expense). Every converted part is re-divided from the
 * converted total, so nothing is lost or created by rounding.
 */
export function inGroupCurrency(expense: GroupExpense, groupCurrency: string): Expense {
  const from = expense.currency ?? groupCurrency;
  if (from.toUpperCase() === groupCurrency.toUpperCase()) return expense;
  if (!expense.fxRate) throw new Error(`"${expense.description}" is in ${from} but has no exchange rate`);

  const rate = expense.fxRate;
  const amount = convert(expense.amount, from, groupCurrency, rate);
  const absorber = mainPayer(expense.payers);
  const payers = allocate(amount, expense.payers, absorber);

  const chargeAmount = expense.charges
    ? Math.min(amount, convert(expense.charges.amount, from, groupCurrency, rate))
    : 0;
  const charges = expense.charges ? { ...expense.charges, amount: chargeAmount } : undefined;

  const split =
    expense.split.type === 'exact'
      ? { type: 'exact' as const, amounts: allocate(amount - chargeAmount, expense.split.amounts, absorber) }
      : expense.split;

  return { id: expense.id, description: expense.description, amount, payers, split, charges };
}
