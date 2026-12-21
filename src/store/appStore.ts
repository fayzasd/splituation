import { createStore } from 'zustand/vanilla';

import { computeBalances, simplifyDebts } from '../lib/balances';
import { balanceImpact, diffExpense, findDuplicate, type FieldChange } from '../lib/changes';
import { inGroupCurrency } from '../lib/fx';
import { dueDates, type Repeat } from '../lib/recurring';
import { checkPayment, type NettedPayment, type PaymentCheck } from '../lib/settle';
import { splitMembers, validateExpenseMoney } from '../lib/split';
import type {
  Cents,
  Charges,
  Group,
  GroupExpense,
  GroupSettlement,
  Member,
  MemberId,
  Settlement,
  Split,
} from '../lib/types';

/** Short random id. Good enough for local data; the server will assign real ids later. */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export interface RecurringRule {
  id: string;
  groupId: string;
  createdBy: MemberId;
  template: NewExpense;
  repeat: Repeat;
  /** Last date an expense was created for (YYYY-MM-DD). */
  lastDone?: string;
}

/** Something that happened in a group. This is the group's history and the source of change flags. */
export interface Activity {
  id: string;
  groupId: string;
  at: string;
  actor?: MemberId;
  kind:
    | 'expense_added'
    | 'expense_edited'
    | 'expense_deleted'
    | 'payment_added'
    | 'netted_payment'
    | 'member_added'
    | 'member_claimed'
    | 'member_left'
    | 'possible_duplicate'
    | 'duplicate_merged';
  expenseId?: string;
  otherExpenseId?: string;
  settlementId?: string;
  memberId?: MemberId;
  /** For edits: which fields changed. */
  changes?: FieldChange[];
  /** How each affected person's balance moved. */
  impact?: Record<MemberId, { before: Cents; after: Cents }>;
  /** Raised when settled-up history changes: an edit or delete after payments were recorded. */
  flagged?: boolean;
  /** For overpayments. */
  warning?: PaymentCheck;
  /** For a netted payment: the groups it combined. */
  groups?: { groupId: string; groupName: string }[];
  /** For a member leaving: what they still owe or are owed, to send to them and each person involved. */
  openRecords?: Settlement[];
}

export interface AppData {
  groups: Record<string, Group>;
  expenses: Record<string, GroupExpense>;
  settlements: Record<string, GroupSettlement>;
  activity: Record<string, Activity>;
  recurring: Record<string, RecurringRule>;
}

export interface NewExpense {
  description: string;
  /** Total in `currency` (or the group's currency), charges included. */
  amount: Cents;
  payers: Record<MemberId, Cents>;
  split: Split;
  charges?: Charges;
  date?: string;
  currency?: string;
  fxRate?: number;
  /** Split equally between everyone in the group. The split given is replaced. */
  fullSplit?: boolean;
  kind?: 'expense' | 'loan';
}

export interface AppActions {
  addGroup(input: {
    name: string;
    currency?: string;
    me?: { name: string; personId: string };
    memberNames?: string[];
  }): string;
  renameGroup(groupId: string, name: string): void;
  deleteGroup(groupId: string): void;
  /** Add a member (a placeholder until someone claims it). Optionally add them to every full-split expense. */
  addMember(groupId: string, name: string, options?: { joinFullSplits?: boolean; actor?: MemberId }): MemberId;
  /** A friend who joined the app takes over their placeholder, history and all. */
  claimMember(groupId: string, memberId: MemberId, personId: string): void;
  /** Remove a member who has no history. Use leaveGroup otherwise. */
  removeMember(groupId: string, memberId: MemberId): void;
  /** Leave a group. Their history stays; returns the open records to notify everyone about. */
  leaveGroup(groupId: string, memberId: MemberId): Settlement[];
  addExpense(groupId: string, input: NewExpense, actor: MemberId): string;
  updateExpense(expenseId: string, input: NewExpense, actor: MemberId): void;
  deleteExpense(expenseId: string, actor: MemberId): void;
  /** Keep one of two duplicate expenses. The actor must have created the one being dropped. */
  mergeDuplicate(keepId: string, dropId: string, actor: MemberId): void;
  /** Record a payment. Overpaying is allowed; the returned check says if it was more than owed. */
  addSettlement(
    groupId: string,
    input: { from: MemberId; to: MemberId; amount: Cents; date?: string },
    actor?: MemberId,
  ): { id: string; check: PaymentCheck };
  /** Record a payment netted across groups: one settlement per group, linked together. */
  recordNettedPayment(netted: NettedPayment, date?: string): string;
  deleteSettlement(settlementId: string): void;
  addRecurring(groupId: string, input: { template: NewExpense; repeat: Repeat }, actor: MemberId): string;
  deleteRecurring(ruleId: string): void;
  /** Create every recurring expense due up to `today` (YYYY-MM-DD). Returns how many were created. */
  runRecurring(today: string): number;
}

export type AppState = AppData & AppActions;

export const emptyData = (): AppData => ({ groups: {}, expenses: {}, settlements: {}, activity: {}, recurring: {} });

function requireGroup(data: AppData, groupId: string): Group {
  const group = data.groups[groupId];
  if (!group) throw new Error(`No group with id ${groupId}`);
  return group;
}

const activeMembers = (group: Group) => group.members.filter((m) => !m.leftAt);

const without = <T>(record: Record<string, T>, keep: (value: T) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([, v]) => keep(v)));

function balancesOf(data: Pick<AppData, 'groups' | 'expenses' | 'settlements'>, groupId: string) {
  const group = data.groups[groupId];
  const expenses = Object.values(data.expenses)
    .filter((e) => e.groupId === groupId)
    .map((e) => inGroupCurrency(e, group.currency));
  const settlements = Object.values(data.settlements).filter((s) => s.groupId === groupId);
  return computeBalances(expenses, settlements);
}

/** Build and check a stored expense from form input. Throws a readable error if anything's off. */
function buildExpense(
  group: Group,
  input: NewExpense,
  base: Pick<GroupExpense, 'id' | 'createdBy' | 'createdAt'> & Partial<GroupExpense>,
): GroupExpense {
  if (!input.description.trim()) throw new Error('An expense needs a description');
  const active = activeMembers(group).map((m) => m.id);
  const split: Split = input.fullSplit ? { type: 'equal', members: active } : input.split;

  const ids = new Set(group.members.map((m) => m.id));
  for (const id of [...Object.keys(input.payers), ...splitMembers(split)]) {
    if (!ids.has(id)) throw new Error('Everyone on an expense must be in this group');
  }
  const currency = input.currency && input.currency !== group.currency ? input.currency.toUpperCase() : undefined;
  if (currency && !(input.fxRate && input.fxRate > 0))
    throw new Error(`Add the ${currency} exchange rate for this date`);

  const expense: GroupExpense = {
    ...base,
    groupId: group.id,
    description: input.description.trim(),
    amount: input.amount,
    payers: Object.fromEntries(Object.entries(input.payers).filter(([, v]) => v > 0)),
    split,
    charges: input.charges?.amount ? input.charges : undefined,
    date: input.date ?? base.date ?? new Date().toISOString(),
    currency,
    fxRate: currency ? input.fxRate : undefined,
    fullSplit: input.fullSplit || undefined,
    kind: input.kind,
  };
  validateExpenseMoney(expense); // amounts add up, and someone besides the payer is involved
  validateExpenseMoney(inGroupCurrency(expense, group.currency));
  return expense;
}

/**
 * Create an app store. Tests build a fresh one each time; the app uses the shared `appStore`.
 * Actions validate their input and throw readable errors on bad data.
 */
export function createAppStore(initial: Partial<AppData> = {}, now: () => string = () => new Date().toISOString()) {
  return createStore<AppState>()((set, get) => {
    const log = (entry: Omit<Activity, 'id' | 'at'>): Activity => {
      const activity: Activity = { id: newId(), at: now(), ...entry };
      set((s) => ({ activity: { ...s.activity, [activity.id]: activity } }));
      return activity;
    };

    /** Was a payment recorded in this group after `since`? Then changing history needs a flag. */
    const paidSince = (groupId: string, since: string) =>
      Object.values(get().settlements).some((s) => s.groupId === groupId && s.date >= since);

    const requireCreator = (expense: GroupExpense, actor: MemberId) => {
      if (expense.createdBy !== actor)
        throw new Error('Only the person who added this expense can change or delete it');
    };

    return {
      ...emptyData(),
      ...initial,

      addGroup({ name, currency = 'AED', me, memberNames = [] }) {
        const trimmed = name.trim();
        if (!trimmed) throw new Error('A group needs a name');
        const at = now();
        const members: Member[] = [
          ...(me ? [{ id: newId(), name: me.name.trim(), personId: me.personId, joinedAt: at }] : []),
          ...memberNames
            .map((n) => n.trim())
            .filter(Boolean)
            .map((n) => ({ id: newId(), name: n, joinedAt: at })),
        ];
        if (members.length === 0) throw new Error('A group needs at least one member');
        const group: Group = { id: newId(), name: trimmed, currency: currency.toUpperCase(), members, createdAt: at };
        set((s) => ({ groups: { ...s.groups, [group.id]: group } }));
        return group.id;
      },

      renameGroup(groupId, name) {
        const group = requireGroup(get(), groupId);
        if (!name.trim()) throw new Error('A group needs a name');
        set((s) => ({ groups: { ...s.groups, [groupId]: { ...group, name: name.trim() } } }));
      },

      deleteGroup(groupId) {
        set((s) => ({
          groups: without(s.groups, (g) => g.id !== groupId),
          expenses: without(s.expenses, (e) => e.groupId !== groupId),
          settlements: without(s.settlements, (x) => x.groupId !== groupId),
          activity: without(s.activity, (a) => a.groupId !== groupId),
          recurring: without(s.recurring, (r) => r.groupId !== groupId),
        }));
      },

      addMember(groupId, name, { joinFullSplits = false, actor } = {}) {
        const group = requireGroup(get(), groupId);
        if (!name.trim()) throw new Error('A member needs a name');
        const member: Member = { id: newId(), name: name.trim(), joinedAt: now() };
        set((s) => ({ groups: { ...s.groups, [groupId]: { ...group, members: [...group.members, member] } } }));
        log({ groupId, actor, kind: 'member_added', memberId: member.id });

        if (joinFullSplits) {
          for (const e of Object.values(get().expenses)) {
            if (e.groupId !== groupId || !e.fullSplit || e.split.type !== 'equal') continue;
            const before = balancesOf(get(), groupId);
            const updated: GroupExpense = { ...e, split: { type: 'equal', members: [...e.split.members, member.id] } };
            set((s) => ({ expenses: { ...s.expenses, [e.id]: updated } }));
            log({
              groupId,
              actor,
              kind: 'expense_edited',
              expenseId: e.id,
              memberId: member.id,
              changes: diffExpense(e, updated),
              impact: balanceImpact(before, balancesOf(get(), groupId)),
              flagged: paidSince(groupId, e.createdAt),
            });
          }
        }
        return member.id;
      },

      claimMember(groupId, memberId, personId) {
        const group = requireGroup(get(), groupId);
        const member = group.members.find((m) => m.id === memberId);
        if (!member) throw new Error('No such member');
        if (member.personId) throw new Error('This spot has already been claimed');
        if (group.members.some((m) => m.personId === personId)) throw new Error('You are already in this group');
        const members = group.members.map((m) => (m.id === memberId ? { ...m, personId } : m));
        set((s) => ({ groups: { ...s.groups, [groupId]: { ...group, members } } }));
        log({ groupId, actor: memberId, kind: 'member_claimed', memberId });
      },

      removeMember(groupId, memberId) {
        const state = get();
        const group = requireGroup(state, groupId);
        const used =
          Object.values(state.expenses).some(
            (e) => e.groupId === groupId && (memberId in e.payers || splitMembers(e.split).includes(memberId)),
          ) ||
          Object.values(state.settlements).some(
            (x) => x.groupId === groupId && (x.from === memberId || x.to === memberId),
          );
        if (used) throw new Error('This member has history in the group. They can leave instead.');
        set((s) => ({
          groups: { ...s.groups, [groupId]: { ...group, members: group.members.filter((m) => m.id !== memberId) } },
        }));
      },

      leaveGroup(groupId, memberId) {
        const group = requireGroup(get(), groupId);
        if (!group.members.some((m) => m.id === memberId && !m.leftAt)) throw new Error('Not a current member');
        const open = simplifyDebts(balancesOf(get(), groupId)).filter((p) => p.from === memberId || p.to === memberId);
        const members = group.members.map((m) => (m.id === memberId ? { ...m, leftAt: now() } : m));
        set((s) => ({ groups: { ...s.groups, [groupId]: { ...group, members } } }));
        log({ groupId, actor: memberId, kind: 'member_left', memberId, openRecords: open });
        return open;
      },

      addExpense(groupId, input, actor) {
        const group = requireGroup(get(), groupId);
        if (!group.members.some((m) => m.id === actor && !m.leftAt))
          throw new Error('Only current members can add expenses');
        const at = now();
        const expense = buildExpense(group, input, { id: newId(), createdBy: actor, createdAt: at });

        const others = Object.values(get().expenses).filter((e) => e.groupId === groupId);
        const dup = findDuplicate(expense, others);
        if (dup?.strength === 'exact' && dup.expense.createdBy !== actor) {
          // Same dinner logged by two people: keep the first, log the merge.
          log({ groupId, actor, kind: 'duplicate_merged', expenseId: dup.expense.id });
          return dup.expense.id;
        }

        const before = balancesOf(get(), groupId);
        set((s) => ({ expenses: { ...s.expenses, [expense.id]: expense } }));
        log({
          groupId,
          actor,
          kind: 'expense_added',
          expenseId: expense.id,
          impact: balanceImpact(before, balancesOf(get(), groupId)),
        });
        if (dup)
          log({ groupId, actor, kind: 'possible_duplicate', expenseId: expense.id, otherExpenseId: dup.expense.id });
        return expense.id;
      },

      updateExpense(expenseId, input, actor) {
        const existing = get().expenses[expenseId];
        if (!existing) throw new Error(`No expense with id ${expenseId}`);
        requireCreator(existing, actor);
        const group = requireGroup(get(), existing.groupId);
        const updated = buildExpense(group, input, existing);
        const before = balancesOf(get(), group.id);
        set((s) => ({ expenses: { ...s.expenses, [expenseId]: updated } }));
        log({
          groupId: group.id,
          actor,
          kind: 'expense_edited',
          expenseId,
          changes: diffExpense(existing, updated),
          impact: balanceImpact(before, balancesOf(get(), group.id)),
          flagged: paidSince(group.id, existing.createdAt),
        });
      },

      deleteExpense(expenseId, actor) {
        const existing = get().expenses[expenseId];
        if (!existing) return;
        requireCreator(existing, actor);
        const before = balancesOf(get(), existing.groupId);
        set((s) => ({ expenses: without(s.expenses, (e) => e.id !== expenseId) }));
        log({
          groupId: existing.groupId,
          actor,
          kind: 'expense_deleted',
          expenseId,
          impact: balanceImpact(before, balancesOf(get(), existing.groupId)),
          flagged: paidSince(existing.groupId, existing.createdAt),
        });
      },

      mergeDuplicate(keepId, dropId, actor) {
        const keep = get().expenses[keepId];
        const drop = get().expenses[dropId];
        if (!keep || !drop || keep.groupId !== drop.groupId) throw new Error('Both expenses must be in the same group');
        requireCreator(drop, actor);
        set((s) => ({ expenses: without(s.expenses, (e) => e.id !== dropId) }));
        log({ groupId: keep.groupId, actor, kind: 'duplicate_merged', expenseId: keepId, otherExpenseId: dropId });
      },

      addSettlement(groupId, { from, to, amount, date }, actor) {
        const group = requireGroup(get(), groupId);
        const ids = new Set(group.members.map((m) => m.id));
        if (!ids.has(from) || !ids.has(to)) throw new Error('Both people must be in this group');
        if (from === to) throw new Error('A payment needs two different people');
        if (!Number.isInteger(amount) || amount <= 0) throw new Error('Amount must be more than zero');
        const check = checkPayment(balancesOf(get(), groupId), { from, to, amount });
        const settlement: GroupSettlement = { id: newId(), groupId, from, to, amount, date: date ?? now() };
        set((s) => ({ settlements: { ...s.settlements, [settlement.id]: settlement } }));
        log({
          groupId,
          actor,
          kind: 'payment_added',
          settlementId: settlement.id,
          warning: check.ok ? undefined : check,
        });
        return { id: settlement.id, check };
      },

      recordNettedPayment(netted, date) {
        const nettedId = newId();
        const at = date ?? now();
        const added: GroupSettlement[] = netted.parts.map((p) => ({
          id: newId(),
          groupId: p.groupId,
          from: p.from,
          to: p.to,
          amount: p.amount,
          date: at,
          nettedId,
        }));
        set((s) => ({ settlements: { ...s.settlements, ...Object.fromEntries(added.map((x) => [x.id, x])) } }));
        const groups = netted.parts.map((p) => ({ groupId: p.groupId, groupName: p.groupName }));
        for (const x of added) log({ groupId: x.groupId, kind: 'netted_payment', settlementId: x.id, groups });
        return nettedId;
      },

      deleteSettlement(settlementId) {
        set((s) => ({ settlements: without(s.settlements, (x) => x.id !== settlementId) }));
      },

      addRecurring(groupId, { template, repeat }, actor) {
        const group = requireGroup(get(), groupId);
        buildExpense(group, template, { id: 'check', createdBy: actor, createdAt: now() }); // validate once up front
        const rule: RecurringRule = { id: newId(), groupId, createdBy: actor, template, repeat };
        set((s) => ({ recurring: { ...s.recurring, [rule.id]: rule } }));
        return rule.id;
      },

      deleteRecurring(ruleId) {
        set((s) => ({ recurring: without(s.recurring, (r) => r.id !== ruleId) }));
      },

      runRecurring(today) {
        let created = 0;
        for (const rule of Object.values(get().recurring)) {
          const group = get().groups[rule.groupId];
          if (!group) continue;
          const dates = dueDates(rule.repeat, today, rule.lastDone);
          for (const day of dates) {
            const expense = {
              ...buildExpense(
                group,
                { ...rule.template, date: `${day}T12:00:00.000Z` },
                {
                  id: newId(),
                  createdBy: rule.createdBy,
                  createdAt: now(),
                },
              ),
              recurringId: rule.id,
            };
            set((s) => ({ expenses: { ...s.expenses, [expense.id]: expense } }));
            log({ groupId: group.id, actor: rule.createdBy, kind: 'expense_added', expenseId: expense.id });
            created++;
          }
          if (dates.length) {
            const lastDone = dates[dates.length - 1];
            set((s) => ({ recurring: { ...s.recurring, [rule.id]: { ...rule, lastDone } } }));
          }
        }
        return created;
      },
    };
  });
}

export type AppStore = ReturnType<typeof createAppStore>;
