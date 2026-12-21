import { beforeEach, describe, expect, it } from 'vitest';

import { createAppStore, type AppStore, type NewExpense } from './appStore';
import {
  groupActivity,
  groupBalances,
  groupExpenses,
  groupLedger,
  groupSettleUp,
  groupTotal,
  nettedPayments,
  shouldNudgeBackup,
} from './selectors';

let store: AppStore;
let groupId: string;
let [me, ben, cy] = ['', '', ''];
let clock = 0;
const now = () => new Date(Date.UTC(2026, 11, 1) + clock++ * 60_000).toISOString();

const equal = (
  description: string,
  amount: number,
  payer: string,
  members: string[],
  extra: Partial<NewExpense> = {},
): NewExpense => ({
  description,
  amount,
  payers: { [payer]: amount },
  split: { type: 'equal', members },
  ...extra,
});

beforeEach(() => {
  clock = 0;
  store = createAppStore({}, now);
  groupId = store
    .getState()
    .addGroup({ name: ' Trip ', me: { name: 'Fayiz', personId: 'p-fayiz' }, memberNames: ['Ben', ' ', 'Cy'] });
  [me, ben, cy] = store.getState().groups[groupId].members.map((m) => m.id);
});

describe('groups and members', () => {
  it('creates a group with me plus placeholders for friends', () => {
    const group = store.getState().groups[groupId];
    expect(group.name).toBe('Trip');
    expect(group.currency).toBe('AED');
    expect(group.members.map((m) => [m.name, m.personId])).toEqual([
      ['Fayiz', 'p-fayiz'],
      ['Ben', undefined],
      ['Cy', undefined],
    ]);
  });

  it('10. a friend claims their placeholder and keeps its history', () => {
    store.getState().addExpense(groupId, equal('Fuel', 900, me, [me, ben, cy]), me);
    store.getState().claimMember(groupId, ben, 'p-ben');
    expect(store.getState().groups[groupId].members[1].personId).toBe('p-ben');
    expect(groupBalances(store.getState(), groupId)[ben]).toBe(-300);
    expect(() => store.getState().claimMember(groupId, ben, 'p-other')).toThrow(/already been claimed/);
    expect(() => store.getState().claimMember(groupId, cy, 'p-ben')).toThrow(/already in this group/);
  });

  it('11. a mid-trip joiner is left out of earlier expenses by default', () => {
    store.getState().addExpense(groupId, equal('Hotel', 900, me, [me, ben, cy], { fullSplit: true }), me);
    const dee = store.getState().addMember(groupId, 'Dee');
    expect(groupBalances(store.getState(), groupId)[dee]).toBe(0);
  });

  it('11. ...or added to every full-split expense, with the change logged', () => {
    store.getState().addExpense(groupId, equal('Hotel', 1200, me, [me, ben, cy], { fullSplit: true }), me);
    store.getState().addExpense(groupId, equal('Snacks', 300, me, [me, ben]), me);
    const dee = store.getState().addMember(groupId, 'Dee', { joinFullSplits: true, actor: me });
    const b = groupBalances(store.getState(), groupId);
    expect(b[dee]).toBe(-300); // a quarter of the hotel, none of the snacks
    expect(b[ben]).toBe(-300 - 150);
    const edit = groupActivity(store.getState(), groupId).find((a) => a.kind === 'expense_edited');
    expect(edit?.impact?.[dee]).toEqual({ before: 0, after: -300 });
  });

  it('11. a full-split expense always includes everyone currently in the group', () => {
    const id = store.getState().addExpense(groupId, equal('Hotel', 900, me, [me], { fullSplit: true }), me);
    expect(store.getState().expenses[id].split).toEqual({ type: 'equal', members: [me, ben, cy] });
  });

  it('12. leaving keeps history and returns what is still open, for notifying everyone involved', () => {
    store.getState().addExpense(groupId, equal('Hotel', 900, me, [me, ben, cy]), me);
    const open = store.getState().leaveGroup(groupId, ben);
    expect(open).toEqual([{ from: ben, to: me, amount: 300 }]);
    const left = store.getState().groups[groupId].members.find((m) => m.id === ben);
    expect(left?.leftAt).toBeTruthy();
    expect(groupBalances(store.getState(), groupId)[ben]).toBe(-300);
    expect(groupActivity(store.getState(), groupId)[0]).toMatchObject({ kind: 'member_left', openRecords: open });
    // They can't be put on new expenses or add them.
    expect(() => store.getState().addExpense(groupId, equal('Taxi', 300, ben, [me, ben]), ben)).toThrow(
      /current members/,
    );
  });

  it('removes a member only while they have no history', () => {
    store.getState().addExpense(groupId, equal('Milk', 300, me, [me, ben]), me);
    expect(() => store.getState().removeMember(groupId, ben)).toThrow(/leave instead/);
    store.getState().removeMember(groupId, cy);
    expect(store.getState().groups[groupId].members).toHaveLength(2);
  });

  it('deleting a group deletes everything in it', () => {
    store.getState().addExpense(groupId, equal('Rent', 900, me, [me, ben, cy]), me);
    store.getState().addSettlement(groupId, { from: ben, to: me, amount: 300 });
    store.getState().deleteGroup(groupId);
    const s = store.getState();
    expect([s.groups, s.expenses, s.settlements, s.activity]).toEqual([{}, {}, {}, {}]);
  });
});

describe('expenses', () => {
  it('adds an expense and updates balances', () => {
    store.getState().addExpense(groupId, equal('Rent', 900, me, [me, ben, cy]), me);
    expect(groupBalances(store.getState(), groupId)).toEqual({ [me]: 600, [ben]: -300, [cy]: -300 });
    expect(groupTotal(store.getState(), groupId)).toBe(900);
  });

  it('3. several payers on one bill', () => {
    store
      .getState()
      .addExpense(
        groupId,
        {
          description: 'Dinner',
          amount: 30000,
          payers: { [me]: 20000, [ben]: 10000 },
          split: { type: 'equal', members: [me, ben, cy] },
        },
        me,
      );
    expect(groupBalances(store.getState(), groupId)).toEqual({ [me]: 10000, [ben]: 0, [cy]: -10000 });
  });

  it('15. a foreign-currency expense counts at its stored rate', () => {
    store
      .getState()
      .addExpense(groupId, equal('Museum', 3000, me, [me, ben, cy], { currency: 'EUR', fxRate: 4.02 }), me);
    expect(groupTotal(store.getState(), groupId)).toBe(12060);
    expect(() =>
      store.getState().addExpense(groupId, equal('Bus', 300, me, [me, ben], { currency: 'EUR' }), me),
    ).toThrow(/exchange rate/);
  });

  it('18. rejects records with nobody besides the payer, outsiders, and bad amounts', () => {
    const add = (input: NewExpense) => () => store.getState().addExpense(groupId, input, me);
    expect(add(equal('Solo', 100, me, [me]))).toThrow(/at least one other person/);
    expect(add(equal('x', 100, me, [me, 'nobody']))).toThrow(/in this group/);
    expect(add(equal(' ', 100, me, [me, ben]))).toThrow(/description/);
    expect(add(equal('x', 0, me, [me, ben]))).toThrow();
    expect(store.getState().expenses).toEqual({});
  });

  it('13. only the person who added an expense can edit or delete it', () => {
    const id = store.getState().addExpense(groupId, equal('Rent', 900, me, [me, ben, cy]), me);
    expect(() => store.getState().updateExpense(id, equal('Rent', 600, me, [me, ben]), ben)).toThrow(/Only the person/);
    expect(() => store.getState().deleteExpense(id, ben)).toThrow(/Only the person/);
    store.getState().updateExpense(id, equal('Rent', 600, ben, [me, ben]), me);
    expect(groupBalances(store.getState(), groupId)).toEqual({ [me]: -300, [ben]: 300, [cy]: 0 });
    store.getState().deleteExpense(id, me);
    expect(groupExpenses(store.getState(), groupId)).toEqual([]);
  });

  it('14. an edit after settling up is flagged, with what changed and who it affects', () => {
    const id = store.getState().addExpense(groupId, equal('Dinner', 9000, me, [me, ben, cy]), me);
    store.getState().addSettlement(groupId, { from: ben, to: me, amount: 3000 });
    store.getState().addSettlement(groupId, { from: cy, to: me, amount: 3000 });
    store.getState().updateExpense(id, equal('Dinner', 12000, me, [me, ben, cy]), me);

    const edit = groupActivity(store.getState(), groupId).find((a) => a.kind === 'expense_edited')!;
    expect(edit.flagged).toBe(true);
    expect(edit.changes?.map((c) => c.field)).toEqual(['amount', 'payers']);
    expect(edit.impact).toEqual({
      [me]: { before: 0, after: 2000 },
      [ben]: { before: 0, after: -1000 },
      [cy]: { before: 0, after: -1000 },
    });
  });

  it('14. an edit before any payments is not flagged', () => {
    const id = store.getState().addExpense(groupId, equal('Dinner', 9000, me, [me, ben, cy]), me);
    store.getState().updateExpense(id, equal('Dinner', 9300, me, [me, ben, cy]), me);
    expect(groupActivity(store.getState(), groupId).find((a) => a.kind === 'expense_edited')?.flagged).toBe(false);
  });

  it('19. the same expense logged by two people is merged and logged', () => {
    const first = store
      .getState()
      .addExpense(groupId, equal('Dinner', 9000, me, [me, ben, cy], { date: '2026-12-20T19:00:00Z' }), me);
    const second = store
      .getState()
      .addExpense(groupId, equal('dinner', 9000, me, [me, ben, cy], { date: '2026-12-20T21:00:00Z' }), ben);
    expect(second).toBe(first);
    expect(groupExpenses(store.getState(), groupId)).toHaveLength(1);
    expect(groupActivity(store.getState(), groupId)[0]).toMatchObject({ kind: 'duplicate_merged', actor: ben });
  });

  it('19. a likely duplicate is kept but flagged, and can be merged by its creator', () => {
    const first = store
      .getState()
      .addExpense(groupId, equal('Dinner', 9000, me, [me, ben, cy], { date: '2026-12-20T19:00:00Z' }), me);
    const second = store
      .getState()
      .addExpense(
        groupId,
        equal('Dinner at the marina', 9000, ben, [me, ben, cy], { date: '2026-12-20T21:00:00Z' }),
        ben,
      );
    expect(second).not.toBe(first);
    expect(groupActivity(store.getState(), groupId)[0]).toMatchObject({
      kind: 'possible_duplicate',
      expenseId: second,
      otherExpenseId: first,
    });
    expect(() => store.getState().mergeDuplicate(first, second, me)).toThrow(/Only the person/);
    store.getState().mergeDuplicate(first, second, ben);
    expect(groupExpenses(store.getState(), groupId).map((e) => e.id)).toEqual([first]);
  });
});

describe('settling up', () => {
  it('7. a recorded payment clears the suggested one, partial payments allowed', () => {
    store.getState().addExpense(groupId, equal('Rent', 900, me, [me, ben, cy]), me);
    expect(store.getState().addSettlement(groupId, { from: ben, to: me, amount: 100 }).check).toEqual({ ok: true });
    expect(groupBalances(store.getState(), groupId)[ben]).toBe(-200);
    for (const p of groupSettleUp(store.getState(), groupId)) store.getState().addSettlement(groupId, p);
    expect(groupSettleUp(store.getState(), groupId)).toEqual([]);
  });

  it('8. overpaying is recorded with a warning', () => {
    store.getState().addExpense(groupId, equal('Rent', 900, me, [me, ben, cy]), me);
    const { check } = store.getState().addSettlement(groupId, { from: ben, to: me, amount: 500 });
    expect(check).toEqual({ ok: false, kind: 'overpay', excess: 200, owed: 300 });
    expect(groupBalances(store.getState(), groupId)[ben]).toBe(200);
    expect(groupActivity(store.getState(), groupId)[0].warning).toEqual(check);
  });

  it('rejects payments to yourself or to outsiders', () => {
    expect(() => store.getState().addSettlement(groupId, { from: me, to: me, amount: 100 })).toThrow();
    expect(() => store.getState().addSettlement(groupId, { from: me, to: 'nobody', amount: 100 })).toThrow();
  });

  it('9. nets across groups and records each part in its own group', () => {
    store.getState().claimMember(groupId, ben, 'p-ben');
    store.getState().addExpense(groupId, equal('Hotel', 40000, me, [me, ben]), me); // Ben owes me 200
    const flat = store
      .getState()
      .addGroup({ name: 'Flat', me: { name: 'Fayiz', personId: 'p-fayiz' }, memberNames: ['Ben'] });
    const [flatMe, flatBen] = store.getState().groups[flat].members.map((m) => m.id);
    store.getState().claimMember(flat, flatBen, 'p-ben');
    store.getState().addExpense(flat, equal('Internet', 30000, flatBen, [flatMe, flatBen]), flatBen); // I owe Ben 150

    const [netted] = nettedPayments(store.getState(), 'p-fayiz');
    expect(netted).toMatchObject({ fromPerson: 'p-ben', toPerson: 'p-fayiz', amount: 5000 });
    expect(netted.parts.map((p) => p.groupName)).toEqual(['Trip', 'Flat']);

    store.getState().recordNettedPayment(netted);
    expect(groupSettleUp(store.getState(), groupId)).toEqual([]);
    expect(groupSettleUp(store.getState(), flat)).toEqual([]);
    expect(groupActivity(store.getState(), flat)[0]).toMatchObject({
      kind: 'netted_payment',
      groups: [{ groupName: 'Trip' }, { groupName: 'Flat' }],
    });
  });
});

describe('17. recurring expenses', () => {
  it('creates each month’s rent once, even if run twice', () => {
    store
      .getState()
      .addRecurring(
        groupId,
        { template: equal('Rent', 300000, me, [me, ben, cy]), repeat: { every: 'month', start: '2026-10-01' } },
        me,
      );
    expect(store.getState().runRecurring('2026-12-21')).toBe(3);
    expect(store.getState().runRecurring('2026-12-21')).toBe(0);
    expect(groupExpenses(store.getState(), groupId).map((e) => e.date.slice(0, 10))).toEqual([
      '2026-12-01',
      '2026-11-01',
      '2026-10-01',
    ]);
    expect(store.getState().runRecurring('2027-01-01')).toBe(1);
  });
});

describe('6. per-person log', () => {
  it('lists everything that touched a member', () => {
    store.getState().addExpense(groupId, equal('Rent', 900, me, [me, ben, cy], { date: '2026-12-01T00:00:00Z' }), me);
    store.getState().addSettlement(groupId, { from: ben, to: me, amount: 300, date: '2026-12-02T00:00:00Z' });
    const ledger = groupLedger(store.getState(), groupId, ben)!;
    expect(ledger.entries.map((e) => [e.kind, e.change, e.balance])).toEqual([
      ['expense', -300, -300],
      ['payment', 300, 0],
    ]);
  });
});

describe('backup nudge', () => {
  const someone = { invites: [{}, {}] as { sharedAt?: string }[] };
  it('waits until there is something to lose', () => {
    expect(shouldNudgeBackup(someone, 0)).toBe(false);
    expect(shouldNudgeBackup(someone, 1)).toBe(true);
    expect(shouldNudgeBackup({ invites: [{ sharedAt: 'x' }] }, 0)).toBe(true);
  });
  it('stops once backed up', () => {
    expect(shouldNudgeBackup({ ...someone, backedUpAt: 'x' }, 3)).toBe(false);
    expect(shouldNudgeBackup(null, 3)).toBe(false);
  });
});
