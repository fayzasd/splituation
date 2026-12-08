/** All money is stored as integer minor units (e.g. cents) to avoid floating point errors. */
export type Cents = number;

export type MemberId = string;

export type Split =
  | { type: 'equal'; members: MemberId[] }
  | { type: 'exact'; amounts: Record<MemberId, Cents> }
  | { type: 'percent'; percents: Record<MemberId, number> }
  | { type: 'shares'; shares: Record<MemberId, number> };

export interface Expense {
  id: string;
  description: string;
  amount: Cents;
  paidBy: MemberId;
  split: Split;
}

export interface Settlement {
  from: MemberId;
  to: MemberId;
  amount: Cents;
}

export interface Member {
  id: MemberId;
  name: string;
}

export interface Group {
  id: string;
  name: string;
  /** ISO 4217 code, e.g. "USD" or "AED". One currency per group for now. */
  currency: string;
  members: Member[];
  createdAt: string;
}

/** An expense as stored: the pure `Expense` plus where and when it belongs. */
export interface GroupExpense extends Expense {
  groupId: string;
  /** ISO date-time the expense happened. */
  date: string;
}

/** A recorded payment between two members of a group. */
export interface GroupSettlement extends Settlement {
  id: string;
  groupId: string;
  date: string;
}
