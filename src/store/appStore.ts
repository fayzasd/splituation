import { createStore } from 'zustand/vanilla';

import { computeShares } from '../lib/split';
import type { Cents, Group, GroupExpense, GroupSettlement, Member, MemberId, Split } from '../lib/types';

/** Short random id. Good enough for local data; the server will assign real ids later. */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export interface AppData {
  groups: Record<string, Group>;
  expenses: Record<string, GroupExpense>;
  settlements: Record<string, GroupSettlement>;
}

export interface NewExpense {
  description: string;
  amount: Cents;
  paidBy: MemberId;
  split: Split;
  date?: string;
}

export interface AppActions {
  addGroup(input: { name: string; currency?: string; memberNames: string[] }): string;
  renameGroup(groupId: string, name: string): void;
  deleteGroup(groupId: string): void;
  addMember(groupId: string, name: string): MemberId;
  removeMember(groupId: string, memberId: MemberId): void;
  addExpense(groupId: string, input: NewExpense): string;
  updateExpense(expenseId: string, input: NewExpense): void;
  deleteExpense(expenseId: string): void;
  addSettlement(groupId: string, input: { from: MemberId; to: MemberId; amount: Cents; date?: string }): string;
  deleteSettlement(settlementId: string): void;
}

export type AppState = AppData & AppActions;

/** Every member id an expense touches: the payer and everyone in the split. */
function membersInSplit(split: Split): MemberId[] {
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

function requireGroup(data: AppData, groupId: string): Group {
  const group = data.groups[groupId];
  if (!group) throw new Error(`No group with id ${groupId}`);
  return group;
}

function validateExpense(group: Group, input: NewExpense): void {
  if (!input.description.trim()) throw new Error('An expense needs a description');
  if (!Number.isInteger(input.amount) || input.amount <= 0)
    throw new Error('Amount must be a positive number of cents');
  const ids = new Set(group.members.map((m) => m.id));
  if (!ids.has(input.paidBy)) throw new Error('The payer is not in this group');
  for (const id of membersInSplit(input.split)) {
    if (!ids.has(id)) throw new Error('Everyone in the split must be in this group');
  }
  computeShares(input.amount, input.split); // throws if the split does not add up
}

const without = <T>(record: Record<string, T>, keep: (value: T) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([, v]) => keep(v)));

/**
 * Create an app store. Tests build a fresh one each time; the app uses the shared `appStore`.
 * Actions validate their input and throw on bad data, so the UI should validate first
 * and treat a throw as a bug.
 */
export function createAppStore(initial: AppData = { groups: {}, expenses: {}, settlements: {} }) {
  return createStore<AppState>()((set, get) => ({
    ...initial,

    addGroup({ name, currency = 'USD', memberNames }) {
      const trimmed = name.trim();
      if (!trimmed) throw new Error('A group needs a name');
      const members: Member[] = memberNames
        .map((n) => n.trim())
        .filter(Boolean)
        .map((n) => ({ id: newId(), name: n }));
      if (members.length === 0) throw new Error('A group needs at least one member');
      const group: Group = { id: newId(), name: trimmed, currency, members, createdAt: new Date().toISOString() };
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
      }));
    },

    addMember(groupId, name) {
      const group = requireGroup(get(), groupId);
      if (!name.trim()) throw new Error('A member needs a name');
      const member: Member = { id: newId(), name: name.trim() };
      set((s) => ({ groups: { ...s.groups, [groupId]: { ...group, members: [...group.members, member] } } }));
      return member.id;
    },

    removeMember(groupId, memberId) {
      const state = get();
      const group = requireGroup(state, groupId);
      const used =
        Object.values(state.expenses).some(
          (e) => e.groupId === groupId && (e.paidBy === memberId || membersInSplit(e.split).includes(memberId)),
        ) ||
        Object.values(state.settlements).some(
          (x) => x.groupId === groupId && (x.from === memberId || x.to === memberId),
        );
      if (used) throw new Error('This member has expenses or payments in the group and cannot be removed');
      set((s) => ({
        groups: { ...s.groups, [groupId]: { ...group, members: group.members.filter((m) => m.id !== memberId) } },
      }));
    },

    addExpense(groupId, input) {
      validateExpense(requireGroup(get(), groupId), input);
      const expense: GroupExpense = {
        id: newId(),
        groupId,
        description: input.description.trim(),
        amount: input.amount,
        paidBy: input.paidBy,
        split: input.split,
        date: input.date ?? new Date().toISOString(),
      };
      set((s) => ({ expenses: { ...s.expenses, [expense.id]: expense } }));
      return expense.id;
    },

    updateExpense(expenseId, input) {
      const existing = get().expenses[expenseId];
      if (!existing) throw new Error(`No expense with id ${expenseId}`);
      validateExpense(requireGroup(get(), existing.groupId), input);
      const updated: GroupExpense = {
        ...existing,
        description: input.description.trim(),
        amount: input.amount,
        paidBy: input.paidBy,
        split: input.split,
        date: input.date ?? existing.date,
      };
      set((s) => ({ expenses: { ...s.expenses, [expenseId]: updated } }));
    },

    deleteExpense(expenseId) {
      set((s) => ({ expenses: without(s.expenses, (e) => e.id !== expenseId) }));
    },

    addSettlement(groupId, { from, to, amount, date }) {
      const group = requireGroup(get(), groupId);
      const ids = new Set(group.members.map((m) => m.id));
      if (!ids.has(from) || !ids.has(to)) throw new Error('Both people must be in this group');
      if (from === to) throw new Error('A payment needs two different people');
      if (!Number.isInteger(amount) || amount <= 0) throw new Error('Amount must be a positive number of cents');
      const settlement: GroupSettlement = {
        id: newId(),
        groupId,
        from,
        to,
        amount,
        date: date ?? new Date().toISOString(),
      };
      set((s) => ({ settlements: { ...s.settlements, [settlement.id]: settlement } }));
      return settlement.id;
    },

    deleteSettlement(settlementId) {
      set((s) => ({ settlements: without(s.settlements, (x) => x.id !== settlementId) }));
    },
  }));
}

export type AppStore = ReturnType<typeof createAppStore>;
