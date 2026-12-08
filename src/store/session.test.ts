import { describe, expect, it } from 'vitest';

import { generateInviteCode } from '../lib/invites';
import { localInviteService } from '../services/inviteService';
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

describe('session', () => {
  it('starts signed out on a fresh phone', async () => {
    const store = createSessionStore({ storage: memoryStorage(), invites: localInviteService });
    expect(store.getState().status).toBe('loading');
    await store.getState().hydrate();
    expect(store.getState().status).toBe('out');
  });

  it('joins with a valid invite, gets invites to hand out, and is remembered', async () => {
    const storage = memoryStorage();
    const store = createSessionStore({ storage, invites: localInviteService });
    await store.getState().hydrate();
    await store.getState().join({ code: generateInviteCode(), name: ' Fayiz ' });
    const me = store.getState().me!;
    expect(store.getState().status).toBe('in');
    expect(me.name).toBe('Fayiz');
    expect(me.invites).toHaveLength(3);

    const relaunched = createSessionStore({ storage, invites: localInviteService });
    await relaunched.getState().hydrate();
    expect(relaunched.getState().me).toEqual(me);
  });

  it('refuses a bad code or an empty name', async () => {
    const store = createSessionStore({ storage: memoryStorage(), invites: localInviteService });
    await expect(store.getState().join({ code: 'NOPE', name: 'A' })).rejects.toThrow('malformed');
    await expect(store.getState().join({ code: generateInviteCode(), name: ' ' })).rejects.toThrow();
    expect(store.getState().me).toBeNull();
  });

  it('starts over instead of crashing on a corrupt saved session', async () => {
    const store = createSessionStore({
      storage: memoryStorage({ 'splituation.session.v1': '{not json' }),
      invites: localInviteService,
    });
    await store.getState().hydrate();
    expect(store.getState().status).toBe('out');
  });

  it('marks an invite as shared and can leave', async () => {
    const storage = memoryStorage();
    const store = createSessionStore({ storage, invites: localInviteService });
    await store.getState().join({ code: generateInviteCode(), name: 'A' });
    const code = store.getState().me!.invites[0].code;
    await store.getState().markInviteShared(code);
    expect(store.getState().me!.invites[0].sharedAt).toBeTruthy();
    await store.getState().leave();
    expect(store.getState().status).toBe('out');
    expect(storage.data).toEqual({});
  });
});
