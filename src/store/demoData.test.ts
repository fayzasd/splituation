import { describe, expect, it } from 'vitest';

import { createAppStore } from './appStore';
import { loadDemoData } from './demoData';
import { groupBalances, myGroups, myTotals, nettedPayments } from './selectors';

describe('demo data', () => {
  it('loads through the normal rules and balances to zero in every group', () => {
    const store = createAppStore();
    loadDemoData(store, { id: 'me', name: 'Fayiz' });
    const s = store.getState();
    expect(Object.keys(s.groups)).toHaveLength(3);
    for (const id of Object.keys(s.groups)) {
      expect(Object.values(groupBalances(s, id)).reduce((a, b) => a + b, 0)).toBe(0);
    }
    const mine = myGroups(s, 'me');
    expect(mine.every((g) => g.myId)).toBe(true);
    expect(myTotals(mine)[0].currency).toBe('AED');
    expect(nettedPayments(s, 'me').length).toBeGreaterThan(0);
  });
});
