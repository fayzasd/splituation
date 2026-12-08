import { describe, expect, it } from 'vitest';

import { formatAccountNumber } from '../lib/accountNumber';
import { generateInviteCode } from '../lib/invites';
import { createLocalAccountService } from '../services/accountService';
import { createLocalInviteService } from '../services/inviteService';
import { createSessionStore, type KeyValueStorage } from './session';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    async get(k) {
      return data[k] ?? null;
    },
    async set(k, v) {
      data[k] = v;
    },
    async remove(k) {
      delete data[k];
    },
  };
}

function setup(storage = memoryStorage()) {
  const store = createSessionStore({
    storage,
    invites: createLocalInviteService(),
    accounts: createLocalAccountService(storage),
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
  });
  return { store, storage };
}

describe('session', () => {
  it('starts signed out on a fresh phone', async () => {
    const { store } = setup();
    expect(store.getState().status).toBe('loading');
    await store.getState().hydrate();
    expect(store.getState().status).toBe('out');
  });

  it('joins with a valid invite, gets an account number and invites, and is remembered', async () => {
    const { store, storage } = setup();
    await store.getState().hydrate();
    await store.getState().join({ code: generateInviteCode(), name: ' Fayiz ' });
    const me = store.getState().me!;
    expect(store.getState().status).toBe('in');
    expect(me.name).toBe('Fayiz');
    expect(me.accountNumber).toMatch(/^\d{16}$/);
    expect(me.invites).toHaveLength(3);

    const relaunched = setup(storage).store;
    await relaunched.getState().hydrate();
    expect(relaunched.getState().me).toEqual(me);
  });

  it('does not sign in until the prepared account is committed', async () => {
    const { store, storage } = setup();
    await store.getState().hydrate();
    const me = await store.getState().prepareAccount({ code: generateInviteCode(), name: 'A' });
    expect(store.getState().status).toBe('out');
    expect(storage.data).toEqual({});
    await store.getState().commitAccount(me);
    expect(store.getState().status).toBe('in');
  });

  it('refuses a bad code or an empty name', async () => {
    const { store } = setup();
    await expect(store.getState().join({ code: 'NOPE', name: 'A' })).rejects.toThrow('malformed');
    await expect(store.getState().join({ code: generateInviteCode(), name: ' ' })).rejects.toThrow();
    expect(store.getState().me).toBeNull();
  });

  it('starts over instead of crashing on a corrupt saved session', async () => {
    const { store } = setup(memoryStorage({ 'splituation.session.v1': '{not json' }));
    await store.getState().hydrate();
    expect(store.getState().status).toBe('out');
  });

  it('gives an account number to a profile saved before they existed', async () => {
    const old = { id: 'x', name: 'A', joinedWith: 'ABCDEFGH', joinedAt: '2026-12-08T00:00:00Z', invites: [] };
    const { store } = setup(memoryStorage({ 'splituation.session.v1': JSON.stringify(old) }));
    await store.getState().hydrate();
    expect(store.getState().me?.accountNumber).toMatch(/^\d{16}$/);
  });

  it('logs out and back in with the account number, keeping invites state', async () => {
    const { store } = setup();
    await store.getState().join({ code: generateInviteCode(), name: 'A' });
    const code = store.getState().me!.invites[0].code;
    await store.getState().markInviteShared(code);
    const me = store.getState().me!;

    await store.getState().leave();
    expect(store.getState().status).toBe('out');

    await store.getState().logIn(formatAccountNumber(me.accountNumber));
    expect(store.getState().status).toBe('in');
    expect(store.getState().me).toEqual(me);
    expect(store.getState().me!.invites[0].sharedAt).toBeTruthy();
  });

  it('remembers that the account number was backed up', async () => {
    const { store, storage } = setup();
    await store.getState().join({ code: generateInviteCode(), name: 'A' });
    expect(store.getState().me!.backedUpAt).toBeUndefined();
    await store.getState().markBackedUp();
    const relaunched = setup(storage).store;
    await relaunched.getState().hydrate();
    expect(relaunched.getState().me!.backedUpAt).toBeTruthy();
  });

  it('rejects a mistyped or unknown account number', async () => {
    const { store } = setup();
    await expect(store.getState().logIn('1234')).rejects.toThrow('malformed');
    await expect(store.getState().logIn('4111 1111 1111 1111')).rejects.toThrow('not_found');
    expect(store.getState().status).not.toBe('in');
  });
});
