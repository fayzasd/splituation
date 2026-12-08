import { computeBalances, simplifyDebts } from '../lib/balances';
import type { Cents, GroupExpense, GroupSettlement, MemberId, Settlement } from '../lib/types';

import type { AppData } from './appStore';

const newestFirst = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date);

export function groupExpenses(data: AppData, groupId: string): GroupExpense[] {
  return Object.values(data.expenses)
    .filter((e) => e.groupId === groupId)
    .sort(newestFirst);
}

export function groupSettlements(data: AppData, groupId: string): GroupSettlement[] {
  return Object.values(data.settlements)
    .filter((s) => s.groupId === groupId)
    .sort(newestFirst);
}

/** Net balance for every member of the group, including members with nothing yet (0). */
export function groupBalances(data: AppData, groupId: string): Record<MemberId, Cents> {
  const group = data.groups[groupId];
  if (!group) return {};
  const raw = computeBalances(groupExpenses(data, groupId), groupSettlements(data, groupId));
  return Object.fromEntries(group.members.map((m) => [m.id, raw[m.id] ?? 0]));
}

/** Suggested payments that would settle the group. */
export function groupSettleUp(data: AppData, groupId: string): Settlement[] {
  return simplifyDebts(groupBalances(data, groupId));
}

/** Total spent in a group (expenses only; payments between members are not spending). */
export function groupTotal(data: AppData, groupId: string): Cents {
  return groupExpenses(data, groupId).reduce((sum, e) => sum + e.amount, 0);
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
