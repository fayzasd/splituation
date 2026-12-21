import type { Cents, Expense, MemberId, Split } from './types';

/**
 * Divide `total` across members in proportion to `weights`, in whole minor units.
 * Leftover units from rounding go to `absorber` (the payer) when they are part of
 * the split; otherwise to the largest fractional remainders. Parts always sum to `total`.
 */
export function allocate(
  total: Cents,
  weights: Record<MemberId, number>,
  absorber?: MemberId,
): Record<MemberId, Cents> {
  const ids = Object.keys(weights).filter((id) => weights[id] > 0);
  const weightSum = ids.reduce((sum, id) => sum + weights[id], 0);
  if (ids.length === 0 || weightSum <= 0) {
    throw new Error('A split needs at least one member with a positive weight');
  }

  const result: Record<MemberId, Cents> = {};
  const remainders: { id: MemberId; remainder: number }[] = [];
  let assigned = 0;
  for (const id of ids) {
    const exact = (total * weights[id]) / weightSum;
    const floor = Math.floor(exact + 1e-9);
    result[id] = floor;
    assigned += floor;
    remainders.push({ id, remainder: exact - floor });
  }

  const leftover = total - assigned;
  if (leftover === 0) return result;
  if (absorber && absorber in result) {
    result[absorber] += leftover;
    return result;
  }
  remainders.sort((a, b) => b.remainder - a.remainder || a.id.localeCompare(b.id));
  for (let i = 0; i < leftover; i++) result[remainders[i % remainders.length].id] += 1;
  return result;
}

/** Everyone a split names, whatever its type. */
export function splitMembers(split: Split): MemberId[] {
  switch (split.type) {
    case 'equal':
      return split.members;
    case 'exact':
      return Object.keys(split.amounts);
    case 'percent':
      return Object.keys(split.percents);
    case 'shares':
      return Object.keys(split.shares);
  }
}

/** Divide `amount` by `split`. The result always sums to `amount`. */
export function computeShares(amount: Cents, split: Split, absorber?: MemberId): Record<MemberId, Cents> {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error('Amount must be a non-negative whole number of minor units');
  }
  switch (split.type) {
    case 'equal': {
      const weights: Record<MemberId, number> = {};
      for (const id of split.members) weights[id] = 1;
      return allocate(amount, weights, absorber);
    }
    case 'shares':
      return allocate(amount, split.shares, absorber);
    case 'percent': {
      const total = Object.values(split.percents).reduce((a, b) => a + b, 0);
      if (Math.abs(total - 100) > 1e-9) throw new Error(`Percentages must add up to 100, got ${total}`);
      return allocate(amount, split.percents, absorber);
    }
    case 'exact': {
      const total = Object.values(split.amounts).reduce((a, b) => a + b, 0);
      if (total !== amount) throw new Error(`Exact amounts add up to ${total}, expected ${amount}`);
      return { ...split.amounts };
    }
  }
}

/** The payer who absorbs rounding: whoever paid the most (ties broken by id, so it's stable). */
export function mainPayer(payers: Record<MemberId, Cents>): MemberId | undefined {
  return Object.entries(payers).sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0]?.[0];
}

/**
 * What each person owes for one expense, charges included. Sums to `expense.amount`.
 * - The bill minus charges is divided by the split.
 * - Charges are divided equally between everyone with a share, or in proportion to their share.
 * - Rounding leftovers go to the main payer when they're in the split.
 */
export function expenseShares(
  expense: Pick<Expense, 'amount' | 'payers' | 'split' | 'charges'>,
  options: { payerAbsorbsRounding?: boolean } = {},
): Record<MemberId, Cents> {
  const absorber = options.payerAbsorbsRounding === false ? undefined : mainPayer(expense.payers);
  const chargeAmount = expense.charges?.amount ?? 0;
  if (!Number.isInteger(chargeAmount) || chargeAmount < 0 || chargeAmount > expense.amount) {
    throw new Error('Charges must be between zero and the total');
  }

  const base = computeShares(expense.amount - chargeAmount, expense.split, absorber);
  if (chargeAmount === 0) return base;

  const sharing = Object.keys(base).filter((id) => base[id] > 0);
  const weights: Record<MemberId, number> = {};
  for (const id of sharing.length ? sharing : Object.keys(base)) {
    weights[id] = expense.charges!.mode === 'proportional' && sharing.length ? base[id] : 1;
  }
  const charges = allocate(chargeAmount, weights, absorber);

  const result: Record<MemberId, Cents> = { ...base };
  for (const [id, c] of Object.entries(charges)) result[id] = (result[id] ?? 0) + c;
  return result;
}

/** Net effect of one expense on each person: what they paid minus what they owe. Sums to zero. */
export function expenseNet(expense: Pick<Expense, 'amount' | 'payers' | 'split' | 'charges'>): Record<MemberId, Cents> {
  const net: Record<MemberId, Cents> = {};
  for (const [id, paid] of Object.entries(expense.payers)) net[id] = (net[id] ?? 0) + paid;
  for (const [id, owed] of Object.entries(expenseShares(expense))) net[id] = (net[id] ?? 0) - owed;
  return net;
}

/**
 * Check an expense's money adds up and that it involves someone besides the payer
 * (every record needs at least one recipient). Throws a readable error otherwise.
 */
export function validateExpenseMoney(expense: Pick<Expense, 'amount' | 'payers' | 'split' | 'charges'>): void {
  if (!Number.isInteger(expense.amount) || expense.amount <= 0) throw new Error('Amount must be more than zero');
  const paid = Object.values(expense.payers);
  if (paid.length === 0) throw new Error('Someone has to have paid');
  if (paid.some((p) => !Number.isInteger(p) || p < 0)) throw new Error('Paid amounts must be zero or more');
  const totalPaid = paid.reduce((a, b) => a + b, 0);
  if (totalPaid !== expense.amount) throw new Error(`Paid amounts add up to ${totalPaid}, expected ${expense.amount}`);
  const net = expenseNet(expense); // throws if the split doesn't add up
  if (Object.values(net).every((v) => v === 0)) {
    throw new Error('This expense needs at least one other person to share it or receive it');
  }
}
