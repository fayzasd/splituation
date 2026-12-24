import { generateInviteCode, INVITES_PER_MEMBER } from '../lib/invites';
import type { KeyValueStorage, Me } from '../store/session';
import type { AccountService, RestoreResult } from './accountService';
import { type ApiClient, ApiRequestError } from './apiClient';
import type { InviteService, RedeemResult } from './inviteService';

export const TOKEN_KEY = 'splituation.token.v1';

/** The session token, kept in the device's secure storage. */
export function createTokenStore(storage: KeyValueStorage) {
  let cached: string | null | undefined;
  return {
    async get() {
      if (cached === undefined) cached = await storage.get(TOKEN_KEY);
      return cached;
    },
    async set(token: string) {
      cached = token;
      await storage.set(TOKEN_KEY, token);
    },
    async clear() {
      cached = null;
      await storage.remove(TOKEN_KEY);
    },
  };
}
export type TokenStore = ReturnType<typeof createTokenStore>;

const reason = (e: unknown) => (e instanceof ApiRequestError ? e.message : 'offline');

/** Invites checked against the server. Codes to hand out are made here and registered when the account is saved. */
export function createRemoteInviteService(client: ApiClient, random: () => number): InviteService {
  return {
    async redeem(code) {
      try {
        return await client.post<RedeemResult>('invites/check', { code });
      } catch (e) {
        return { ok: false, reason: reason(e) === 'malformed' ? 'malformed' : 'offline' };
      }
    },
    async issueInvites() {
      return Array.from({ length: INVITES_PER_MEMBER }, () => generateInviteCode(random));
    },
  };
}

/** Accounts on the server: the first save makes the account (using up the invite), later saves update it. */
export function createRemoteAccountService(client: ApiClient, tokens: TokenStore): AccountService {
  return {
    async save(me: Me) {
      if (await tokens.get()) {
        await client.put('account', { me });
        return;
      }
      const { token } = await client.post<{ token: string }>('account', { me });
      await tokens.set(token);
    },
    async restore(accountNumber): Promise<RestoreResult> {
      try {
        const { me, token } = await client.post<{ me: Me; token: string }>('login', { accountNumber });
        await tokens.set(token);
        return { ok: true, me };
      } catch (e) {
        return { ok: false, reason: reason(e) === 'not_found' ? 'not_found' : 'offline' };
      }
    },
  };
}
