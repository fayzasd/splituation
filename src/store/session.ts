import { createStore } from 'zustand/vanilla';

import { generateAccountNumber, normalizeAccountNumber } from '../lib/accountNumber';
import type { AccountService } from '../services/accountService';
import type { InviteService } from '../services/inviteService';
import { newId } from './appStore';

export interface Invite {
  code: string;
  /** When this person last opened the share sheet for it. */
  sharedAt?: string;
}

export interface Me {
  id: string;
  name: string;
  /** 16 digits. The only thing needed to log in on another phone. Keep it private. */
  accountNumber: string;
  /** The code this person joined with. */
  joinedWith: string;
  invitedBy?: string;
  joinedAt: string;
  /** When this person said they'd saved their account number somewhere safe. */
  backedUpAt?: string;
  invites: Invite[];
}

export type SessionStatus = 'loading' | 'out' | 'in';

export interface SessionState {
  status: SessionStatus;
  me: Me | null;
  /** Read the saved session from the device. Call once on launch. */
  hydrate(): Promise<void>;
  /**
   * Redeem an invite and make a new profile with its account number, without signing in yet,
   * so the person can save their number first. Throws 'malformed' etc. on a bad invite.
   */
  prepareAccount(input: { code: string; name: string }): Promise<Me>;
  /** Save a prepared profile and sign in. */
  commitAccount(me: Me): Promise<void>;
  /** prepareAccount + commitAccount in one go. */
  join(input: { code: string; name: string }): Promise<void>;
  /** Log in with an account number. Throws 'malformed' or 'not_found' (or 'offline'). */
  logIn(accountNumber: string): Promise<void>;
  markInviteShared(code: string): Promise<void>;
  /** Record that the account number has been saved somewhere outside the app. */
  markBackedUp(): Promise<void>;
  /** Log out on this phone. The account stays, so the account number brings it back. */
  leave(): Promise<void>;
}

export interface KeyValueStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const KEY = 'splituation.session.v1';

export function createSessionStore(deps: {
  storage: KeyValueStorage;
  invites: InviteService;
  accounts: AccountService;
  /** Cryptographically secure random bytes, used for account numbers. */
  randomBytes: (count: number) => Uint8Array;
}) {
  const { storage, invites, accounts, randomBytes } = deps;

  return createStore<SessionState>()((set, get) => {
    const save = async (me: Me) => {
      // The account is saved first, so a refused invite never leaves a half-made session on the device.
      await accounts.save(me);
      await storage.set(KEY, JSON.stringify(me));
      set({ me, status: 'in' });
    };

    return {
      status: 'loading',
      me: null,

      async hydrate() {
        try {
          const raw = await storage.get(KEY);
          const me = raw ? (JSON.parse(raw) as Me) : null;
          if (!me?.id || !me.name) return set({ me: null, status: 'out' });
          // Profiles saved before account numbers existed get one now.
          if (!me.accountNumber) return save({ ...me, accountNumber: generateAccountNumber(randomBytes) });
          set({ me, status: 'in' });
        } catch {
          // A corrupt or unreadable session should never lock someone out; start over.
          set({ me: null, status: 'out' });
        }
      },

      async join(input) {
        await get().commitAccount(await get().prepareAccount(input));
      },

      async commitAccount(me) {
        await save(me);
      },

      async prepareAccount({ code, name }) {
        const trimmed = name.trim();
        if (!trimmed) throw new Error('Tell us what friends should call you.');
        const result = await invites.redeem(code, trimmed);
        if (!result.ok) throw new Error(result.reason);
        const id = newId();
        const codes = await invites.issueInvites(id);
        return {
          id,
          name: trimmed,
          accountNumber: generateAccountNumber(randomBytes),
          joinedWith: result.code,
          invitedBy: result.invitedBy,
          joinedAt: new Date().toISOString(),
          invites: codes.map((c) => ({ code: c })),
        };
      },

      async logIn(input) {
        const accountNumber = normalizeAccountNumber(input);
        if (!accountNumber) throw new Error('malformed');
        const result = await accounts.restore(accountNumber);
        if (!result.ok) throw new Error(result.reason);
        await save(result.me);
      },

      async markInviteShared(code) {
        const me = get().me;
        if (!me) return;
        const sharedAt = new Date().toISOString();
        await save({ ...me, invites: me.invites.map((i) => (i.code === code ? { ...i, sharedAt } : i)) });
      },

      async markBackedUp() {
        const me = get().me;
        if (me) await save({ ...me, backedUpAt: new Date().toISOString() });
      },

      async leave() {
        await storage.remove(KEY);
        set({ me: null, status: 'out' });
      },
    };
  });
}

export type SessionStore = ReturnType<typeof createSessionStore>;
