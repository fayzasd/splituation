/** Money as an integer number of the currency's smallest unit. See money.ts. */
export type Cents = number;

export type MemberId = string;

/** How the base amount (total minus any charges) is divided. */
export type Split =
  | { type: 'equal'; members: MemberId[] }
  | { type: 'exact'; amounts: Record<MemberId, Cents> }
  | { type: 'percent'; percents: Record<MemberId, number> }
  | { type: 'shares'; shares: Record<MemberId, number> };

/** Tax, service charge or tip on top of the bill. */
export interface Charges {
  amount: Cents;
  /** equal: same for everyone in the split. proportional: by each person's share of the bill. */
  mode: 'equal' | 'proportional';
  label?: string;
}

/** The money part of an expense, in one currency. */
export interface Expense {
  id: string;
  description: string;
  /** Total, including charges. */
  amount: Cents;
  /** Who paid how much. Several people can pay one bill. Sums to `amount`. */
  payers: Record<MemberId, Cents>;
  split: Split;
  charges?: Charges;
}

export interface Settlement {
  from: MemberId;
  to: MemberId;
  amount: Cents;
}

export interface Member {
  id: MemberId;
  name: string;
  /**
   * The app account behind this member. Missing for a placeholder: a friend
   * who isn't on the app yet and can claim this spot later.
   */
  personId?: string;
  joinedAt?: string;
  /** Set when they leave. Their history and any open balance stay visible. */
  leftAt?: string;
}

export interface Group {
  id: string;
  name: string;
  /** ISO 4217 code. Balances are kept in this currency. */
  currency: string;
  members: Member[];
  createdAt: string;
  /** Sample data from "Try demo": kept on this device and never shared. */
  demo?: boolean;
}

/** An expense as stored in a group. */
export interface GroupExpense extends Expense {
  groupId: string;
  /** ISO date-time the expense happened. */
  date: string;
  /** Member who added it. Only they can edit or delete it. */
  createdBy: MemberId;
  createdAt: string;
  /** Currency the bill was in. Missing means the group's currency. */
  currency?: string;
  /** Units of group currency per 1 unit of `currency`, as of the expense's date. */
  fxRate?: number;
  /** Split equally between everyone in the group; mid-trip joiners can be added to it. */
  fullSplit?: boolean;
  /** 'loan' is money lent directly, e.g. "I lent Omar 200". */
  kind?: 'expense' | 'loan';
  recurringId?: string;
}

/** A recorded payment between two members of a group. */
export interface GroupSettlement extends Settlement {
  id: string;
  groupId: string;
  date: string;
  /** Set when this payment was one part of a payment netted across groups. */
  nettedId?: string;
}
