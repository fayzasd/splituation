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
