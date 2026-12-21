import { computeBalances, simplifyDebts } from '../lib/balances';
import { inGroupCurrency } from '../lib/fx';
import { memberLedger, type Ledger } from '../lib/ledger';
import { netAcrossGroups, type NettedPayment } from '../lib/settle';
import type { Cents, Expense, GroupExpense, GroupSettlement, MemberId, Settlement } from '../lib/types';

import type { Activity, AppData } from './appStore';

type MoneyData = Pick<AppData, 'groups' | 'expenses' | 'settlements'>;

const newestFirst = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);

export function groupExpenses(data: MoneyData, groupId: string): GroupExpense[] {
  return Object.values(data.expenses)
    .filter((e) => e.groupId === groupId)
    .sort(newestFirst);
}

export function groupSettlements(data: MoneyData, groupId: string): GroupSettlement[] {
  return Object.values(data.settlements)
    .filter((s) => s.groupId === groupId)
    .sort(newestFirst);
}

/** The group's expenses converted to its currency, ready for the balance maths. */
function convertedExpenses(data: MoneyData, groupId: string): Expense[] {
  const group = data.groups[groupId];
  return group ? groupExpenses(data, groupId).map((e) => inGroupCurrency(e, group.currency)) : [];
}

/** Net balance for every member of the group, including members with nothing yet (0). */
export function groupBalances(data: MoneyData, groupId: string): Record<MemberId, Cents> {
  const group = data.groups[groupId];
  if (!group) return {};
  const raw = computeBalances(convertedExpenses(data, groupId), groupSettlements(data, groupId));
  return Object.fromEntries(group.members.map((m) => [m.id, raw[m.id] ?? 0]));
}

/** Suggested payments that would settle the group (simplified). */
export function groupSettleUp(data: MoneyData, groupId: string): Settlement[] {
  return simplifyDebts(groupBalances(data, groupId));
}

/** Total spent in a group, in its currency (payments between members are not spending). */
export function groupTotal(data: MoneyData, groupId: string): Cents {
  return convertedExpenses(data, groupId).reduce((sum, e) => sum + e.amount, 0);
}

/** Everything in a group that touched one member: the per-person log. */
export function groupLedger(data: MoneyData, groupId: string, memberId: MemberId): Ledger | null {
  const group = data.groups[groupId];
  if (!group) return null;
  return memberLedger(group.currency, groupExpenses(data, groupId), groupSettlements(data, groupId), memberId);
}

/** Payments to the same person combined across all of `personId`'s groups. */
export function nettedPayments(data: MoneyData, personId: string): NettedPayment[] {
  const groups = Object.values(data.groups).filter((g) => g.members.some((m) => m.personId === personId));
  const all = netAcrossGroups(
    groups.map((g) => ({
      groupId: g.id,
      groupName: g.name,
      currency: g.currency,
      payments: groupSettleUp(data, g.id),
      people: Object.fromEntries(g.members.map((m) => [m.id, m.personId])),
    })),
  );
  return all.filter((n) => n.fromPerson === personId || n.toPerson === personId);
}

export function groupActivity(data: AppData, groupId: string): Activity[] {
  return Object.values(data.activity)
    .filter((a) => a.groupId === groupId)
    .sort((a, b) => b.at.localeCompare(a.at));
}

/** The member in a group that is this app user, if any. */
export function myMemberId(data: MoneyData, groupId: string, personId: string | undefined): MemberId | undefined {
  return data.groups[groupId]?.members.find((m) => m.personId === personId)?.id;
}

/**
 * Nudge someone to back up their account number once there's something to lose:
 * they're in a group or have sent an invite, and haven't backed it up yet.
 */
export function shouldNudgeBackup(
  me: { backedUpAt?: string; invites: { sharedAt?: string }[] } | null,
  groupCount: number,
): boolean {
  if (!me || me.backedUpAt) return false;
  return groupCount > 0 || me.invites.some((i) => i.sharedAt);
}
