import type { Cents, MemberId, Split } from './types';

/**
 * Divide `total` across members in proportion to `weights`, using integer cents.
 * Leftover cents go to the members with the largest fractional remainder,
 * so the parts always add up to exactly `total`.
 */
function allocate(total: Cents, weights: Record<MemberId, number>): Record<MemberId, Cents> {
  const ids = Object.keys(weights);
  const weightSum = ids.reduce((sum, id) => sum + weights[id], 0);
  if (ids.length === 0 || weightSum <= 0) {
    throw new Error('A split needs at least one member with a positive weight');
  }

  const result: Record<MemberId, Cents> = {};
  const remainders: { id: MemberId; remainder: number }[] = [];
  let assigned = 0;

  for (const id of ids) {
    const exact = (total * weights[id]) / weightSum;
    const floor = Math.floor(exact);
    result[id] = floor;
    assigned += floor;
    remainders.push({ id, remainder: exact - floor });
  }

  // Stable order: largest remainder first, then by member id for determinism.
  remainders.sort((a, b) => b.remainder - a.remainder || a.id.localeCompare(b.id));
  for (let i = 0; i < total - assigned; i++) {
    result[remainders[i].id] += 1;
  }
  return result;
}

/** How much each member owes for one expense. The values always sum to `amount`. */
export function computeShares(amount: Cents, split: Split): Record<MemberId, Cents> {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error('Amount must be a non-negative integer number of cents');
  }

  switch (split.type) {
    case 'equal': {
      const weights: Record<MemberId, number> = {};
      for (const id of split.members) weights[id] = 1;
      return allocate(amount, weights);
    }
    case 'shares':
      return allocate(amount, split.shares);
    case 'percent': {
      const total = Object.values(split.percents).reduce((a, b) => a + b, 0);
      if (Math.abs(total - 100) > 1e-9) {
        throw new Error(`Percentages must add up to 100, got ${total}`);
      }
      return allocate(amount, split.percents);
    }
    case 'exact': {
      const total = Object.values(split.amounts).reduce((a, b) => a + b, 0);
      if (total !== amount) {
        throw new Error(`Exact amounts add up to ${total}, expected ${amount}`);
      }
      return { ...split.amounts };
    }
  }
}
