import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';

import { generateInviteCode } from '../lib/invites';
import { createApiClient } from '../services/apiClient';
import { createApi } from '../server/api';
import { resetSchemaCache } from '../server/db';
import { handle } from '../server/routes';
import { createAppStore } from '../store/appStore';
import { loadDemoData } from '../store/demoData';
import type { KeyValueStorage } from '../store/persist';
import { createSync } from './sync';

const FOUNDER = generateInviteCode();
const mem = (): KeyValueStorage => {
  const d: Record<string, string> = {};
  return { getItem: async (k) => d[k] ?? null, setItem: async (k, v) => void (d[k] = v) };
};

let api: ReturnType<typeof createApi>;
beforeEach(() => {
  resetSchemaCache();
  const pg = new PGlite();
  api = createApi({ query: async (t, p) => (await pg.query(t, p)).rows as never }, { founderCode: FOUNDER });
});

/** One person's phone: its own store, talking to the shared server through the real routes. */
const device = (token: string) => {
  const store = createAppStore();
  const client = createApiClient({
    base: () => 'http://test',
    token: async () => token,
    fetcher: (url, init) => handle(api, new Request(url, init)),
  });
  return { store, client, sync: createSync({ store, client, storage: mem(), signedIn: async () => true }) };
};

const account = async (name: string, code: string) => {
  const me = {
    id: `p-${name}`,
    name,
    accountNumber: '4111111111111111',
    joinedWith: code,
    joinedAt: '2026-12-24',
    invites: [{ code: generateInviteCode() }],
  };
  me.accountNumber = (await import('../lib/accountNumber')).generateAccountNumber((n) =>
    crypto.getRandomValues(new Uint8Array(n)),
  );
  const { token } = await api.createAccount(me);
  return { me, token };
};

describe('sync between two people', () => {
  it('shares a group, its expenses, edits and deletes', async () => {
    const fayiz = await account('Fayiz', FOUNDER);
    const sara = await account('Sara', fayiz.me.invites[0].code);
    const a = device(fayiz.token);
    const b = device(sara.token);

    const g = a.store
      .getState()
      .addGroup({ name: 'Hatta', me: { name: 'Fayiz', personId: 'p-Fayiz' }, memberNames: ['Sara'] });
    const [fi, si] = a.store.getState().groups[g].members.map((m) => m.id);
    const e = a.store
      .getState()
      .addExpense(
        g,
        { description: 'Fuel', amount: 12000, payers: { [fi]: 12000 }, split: { type: 'equal', members: [fi, si] } },
        fi,
      );
    // Sample groups never leave the device.
    loadDemoData(a.store, { id: 'p-Fayiz', name: 'Fayiz' });
    await a.sync.sync();

    const { joinToken } = await api.groupLink(fayiz.token, g);
    await api.joinGroup(sara.token, g, joinToken);
    await b.sync.sync();
    expect(Object.keys(b.store.getState().groups)).toEqual([g]);
    expect(b.store.getState().expenses[e].amount).toBe(12000);

    // Sara takes her spot; Fayiz sees it.
    b.store.getState().claimMember(g, si, 'p-Sara');
    await b.sync.sync();
    await a.sync.sync();
    expect(a.store.getState().groups[g].members.find((m) => m.id === si)?.personId).toBe('p-Sara');

    // Fayiz edits, then deletes; Sara follows.
    a.store
      .getState()
      .updateExpense(
        e,
        { description: 'Fuel', amount: 15000, payers: { [fi]: 15000 }, split: { type: 'equal', members: [fi, si] } },
        fi,
      );
    await a.sync.sync();
    await b.sync.sync();
    expect(b.store.getState().expenses[e].amount).toBe(15000);
    a.store.getState().deleteExpense(e, fi);
    await a.sync.sync();
    await b.sync.sync();
    expect(b.store.getState().expenses[e]).toBeUndefined();
    expect(Object.values(b.store.getState().activity).length).toBeGreaterThan(2);
  });
});
