import type { KeyValueStorage, Me } from '../store/session';

export type RestoreResult = { ok: true; me: Me } | { ok: false; reason: 'not_found' | 'offline' };

/**
 * Where accounts live, so an account number can bring someone back in on any phone.
 * Screens and the session store only use this interface.
 */
export interface AccountService {
  /** Save (or update) this person's account under their account number. */
  save(me: Me): Promise<void>;
  /** Find the account for a (valid, normalized) account number. */
  restore(accountNumber: string): Promise<RestoreResult>;
}

const KEY = 'splituation.accounts.v1';

/**
 * Local stand-in until the backend exists: keeps accounts in this phone's secure storage.
 * Logging back in on the same phone works (for example after "Log out"); logging in on a
 * different phone needs the server. The Supabase version will store only a hash of the
 * number, rate-limit attempts, and return the account with its groups.
 */
export function createLocalAccountService(storage: KeyValueStorage): AccountService {
  const readAll = async (): Promise<Record<string, Me>> => {
    try {
      return JSON.parse((await storage.get(KEY)) ?? '{}') as Record<string, Me>;
    } catch {
      return {};
    }
  };

  return {
    async save(me) {
      const all = await readAll();
      all[me.accountNumber] = me;
      await storage.set(KEY, JSON.stringify(all));
    },
    async restore(accountNumber) {
      const me = (await readAll())[accountNumber];
      return me ? { ok: true, me } : { ok: false, reason: 'not_found' };
    },
  };
}
