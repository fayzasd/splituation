import { beforeEach, describe, expect, it } from 'vitest';

import { createAppStore, type AppStore } from './appStore';
import { groupBalances, groupExpenses, groupSettleUp, groupTotal, shouldNudgeBackup } from './selectors';

let store: AppStore;
let groupId: string;
let [a, b, c] = ['', '', ''];

beforeEach(() => {
  store = createAppStore();
  groupId = store.getState().addGroup({ name: ' Flat ', memberNames: ['Ana', 'Ben', ' ', 'Cy'] });
  [a, b, c] = store.getState().groups[groupId].members.map((m) => m.id);
});

describe('groups and members', () => {
  it('creates a group, trimming names and skipping blank members', () => {
    const group = store.getState().groups[groupId];
    expect(group.name).toBe('Flat');
    expect(group.members.map((m) => m.name)).toEqual(['Ana', 'Ben', 'Cy']);
    expect(group.currency).toBe('USD');
  });

  it('rejects a group with no name or no members', () => {
    expect(() => store.getState().addGroup({ name: ' ', memberNames: ['x'] })).toThrow();
    expect(() => store.getState().addGroup({ name: 'x', memberNames: [] })).toThrow();
  });

  it('removes a member only while they have no expenses', () => {
    const d = store.getState().addMember(groupId, 'Dee');
    store
      .getState()
      .addExpense(groupId, { description: 'Milk', amount: 300, paidBy: a, split: { type: 'equal', members: [a, b] } });
    expect(() => store.getState().removeMember(groupId, b)).toThrow();
    store.getState().removeMember(groupId, d);
    expect(store.getState().groups[groupId].members).toHaveLength(3);
  });

  it('deleting a group deletes its expenses and payments', () => {
    store.getState().addExpense(groupId, {
      description: 'Rent',
      amount: 900,
      paidBy: a,
      split: { type: 'equal', members: [a, b, c] },
    });
    store.getState().addSettlement(groupId, { from: b, to: a, amount: 300 });
    store.getState().deleteGroup(groupId);
    const s = store.getState();
    expect(s.groups).toEqual({});
    expect(s.expenses).toEqual({});
    expect(s.settlements).toEqual({});
  });
});

describe('expenses', () => {
  it('adds an expense and updates balances', () => {
    store.getState().addExpense(groupId, {
      description: 'Rent',
      amount: 900,
      paidBy: a,
      split: { type: 'equal', members: [a, b, c] },
    });
    expect(groupBalances(store.getState(), groupId)).toEqual({ [a]: 600, [b]: -300, [c]: -300 });
    expect(groupTotal(store.getState(), groupId)).toBe(900);
  });

  it('rejects expenses that do not add up or involve outsiders', () => {
    const add = store.getState().addExpense;
    expect(() =>
      add(groupId, { description: 'x', amount: 100, paidBy: a, split: { type: 'exact', amounts: { [a]: 50 } } }),
    ).toThrow();
    expect(() =>
      add(groupId, { description: 'x', amount: 100, paidBy: 'nobody', split: { type: 'equal', members: [a] } }),
    ).toThrow();
    expect(() =>
      add(groupId, { description: 'x', amount: 100, paidBy: a, split: { type: 'equal', members: [a, 'nobody'] } }),
    ).toThrow();
    expect(() =>
      add(groupId, { description: ' ', amount: 100, paidBy: a, split: { type: 'equal', members: [a] } }),
    ).toThrow();
    expect(() =>
      add(groupId, { description: 'x', amount: 0, paidBy: a, split: { type: 'equal', members: [a] } }),
    ).toThrow();
    expect(store.getState().expenses).toEqual({});
  });

  it('edits and deletes an expense', () => {
    const id = store.getState().addExpense(groupId, {
      description: 'Rent',
      amount: 900,
      paidBy: a,
      split: { type: 'equal', members: [a, b, c] },
    });
    store
      .getState()
      .updateExpense(id, { description: 'Rent', amount: 600, paidBy: b, split: { type: 'equal', members: [a, b] } });
    expect(groupBalances(store.getState(), groupId)).toEqual({ [a]: -300, [b]: 300, [c]: 0 });
    store.getState().deleteExpense(id);
    expect(groupExpenses(store.getState(), groupId)).toEqual([]);
  });

  it('lists expenses newest first', () => {
    const add = (description: string, date: string) =>
      store
        .getState()
        .addExpense(groupId, { description, amount: 100, paidBy: a, split: { type: 'equal', members: [a] }, date });
    add('old', '2026-01-01T00:00:00.000Z');
    add('new', '2026-02-01T00:00:00.000Z');
    expect(groupExpenses(store.getState(), groupId).map((e) => e.description)).toEqual(['new', 'old']);
  });
});

describe('settling up', () => {
  it('a recorded payment clears the suggested one', () => {
    store.getState().addExpense(groupId, {
      description: 'Rent',
      amount: 900,
      paidBy: a,
      split: { type: 'equal', members: [a, b, c] },
    });
    const suggested = groupSettleUp(store.getState(), groupId);
    expect(suggested).toHaveLength(2);
    for (const p of suggested) store.getState().addSettlement(groupId, p);
    expect(groupSettleUp(store.getState(), groupId)).toEqual([]);
    expect(Object.values(groupBalances(store.getState(), groupId)).every((v) => v === 0)).toBe(true);
  });

  it('rejects payments to yourself or to outsiders', () => {
    expect(() => store.getState().addSettlement(groupId, { from: a, to: a, amount: 100 })).toThrow();
    expect(() => store.getState().addSettlement(groupId, { from: a, to: 'nobody', amount: 100 })).toThrow();
  });
});

describe('backup nudge', () => {
  const me = { invites: [{}, {}] as { sharedAt?: string }[] };
  it('waits until there is something to lose', () => {
    expect(shouldNudgeBackup(me, 0)).toBe(false);
    expect(shouldNudgeBackup(me, 1)).toBe(true);
    expect(shouldNudgeBackup({ invites: [{ sharedAt: 'x' }] }, 0)).toBe(true);
  });
  it('stops once backed up', () => {
    expect(shouldNudgeBackup({ ...me, backedUpAt: 'x' }, 3)).toBe(false);
    expect(shouldNudgeBackup(null, 3)).toBe(false);
  });
});
