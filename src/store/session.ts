import { createStore } from 'zustand/vanilla';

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
  /** The code this person joined with. */
  joinedWith: string;
  invitedBy?: string;
  joinedAt: string;
  invites: Invite[];
}

export type SessionStatus = 'loading' | 'out' | 'in';

export interface SessionState {
  status: SessionStatus;
  me: Me | null;
  /** Read the saved session from the device. Call once on launch. */
  hydrate(): Promise<void>;
  /** Redeem an invite and create this person's local profile. Throws with a readable message on failure. */
  join(input: { code: string; name: string }): Promise<void>;
  markInviteShared(code: string): Promise<void>;
  /** Forget this person on this phone (also handy while testing the entry flow). */
  leave(): Promise<void>;
}

export interface KeyValueStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const KEY = 'splituation.session.v1';

export function createSessionStore(deps: { storage: KeyValueStorage; invites: InviteService }) {
  const { storage, invites } = deps;

  return createStore<SessionState>()((set, get) => {
    const save = async (me: Me) => {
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
          set(me?.id && me.name ? { me, status: 'in' } : { me: null, status: 'out' });
        } catch {
          // A corrupt or unreadable session should never lock someone out; start over.
          set({ me: null, status: 'out' });
        }
      },

      async join({ code, name }) {
        const trimmed = name.trim();
        if (!trimmed) throw new Error('Tell us what friends should call you.');
        const result = await invites.redeem(code, trimmed);
        if (!result.ok) throw new Error(result.reason);
        const id = newId();
        const codes = await invites.issueInvites(id);
        await save({
          id,
          name: trimmed,
          joinedWith: result.code,
          invitedBy: result.invitedBy,
          joinedAt: new Date().toISOString(),
          invites: codes.map((c) => ({ code: c })),
        });
      },

      async markInviteShared(code) {
        const me = get().me;
        if (!me) return;
        const sharedAt = new Date().toISOString();
        await save({ ...me, invites: me.invites.map((i) => (i.code === code ? { ...i, sharedAt } : i)) });
      },

      async leave() {
        await storage.remove(KEY);
        set({ me: null, status: 'out' });
      },
    };
  });
}

export type SessionStore = ReturnType<typeof createSessionStore>;
