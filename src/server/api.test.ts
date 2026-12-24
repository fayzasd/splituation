import { PGlite } from '@electric-sql/pglite';
import { beforeEach, describe, expect, it } from 'vitest';

import { generateAccountNumber } from '../lib/accountNumber';
import { generateInviteCode } from '../lib/invites';
import type { Me } from '../store/session';
import { ApiError, createApi } from './api';
import { resetSchemaCache } from './db';

const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const FOUNDER = generateInviteCode();

const person = (name: string, joinedWith: string, invites = 3): Me => ({
  id: `p-${name}-${Math.random().toString(36).slice(2)}`,
  name,
  accountNumber: generateAccountNumber(bytes),
  joinedWith,
  joinedAt: new Date().toISOString(),
  invites: Array.from({ length: invites }, () => ({ code: generateInviteCode() })),
});

const fails = async (p: Promise<unknown>, code: string) => {
  const e = await p.then(
    () => null,
    (err) => err,
  );
  expect(e).toBeInstanceOf(ApiError);
  expect(e.code).toBe(code);
};

let api: ReturnType<typeof createApi>;
beforeEach(async () => {
  resetSchemaCache();
  const pg = new PGlite();
  api = createApi({ query: async (t, p) => (await pg.query(t, p)).rows as never }, { founderCode: FOUNDER });
});

describe('server api', () => {
  it('lets the founder in once, then only through real, unused invites', async () => {
    expect(await api.checkInvite(FOUNDER)).toMatchObject({ ok: true });
    const founder = person('Fayiz', FOUNDER);
    const { token } = await api.createAccount(founder);
    expect(token).toBeTruthy();
    expect(await api.checkInvite(FOUNDER)).toMatchObject({ ok: false, reason: 'used' });
    await fails(api.createAccount(person('Copycat', FOUNDER)), 'used');

    expect(await api.checkInvite(generateInviteCode())).toMatchObject({ ok: false, reason: 'unknown' });
    expect(await api.checkInvite('nope')).toMatchObject({ ok: false, reason: 'malformed' });

    const code = founder.invites[0].code;
    expect(await api.checkInvite(code)).toEqual({ ok: true, code, invitedBy: 'Fayiz' });
    await api.createAccount(person('Sara', code));
    await fails(api.createAccount(person('Omar', code)), 'used');
    await fails(api.createAccount(person('Greedy', founder.invites[1].code, 10)), 'too_many_invites');
  });

  it('logs in on another device with the account number only', async () => {
    const me = person('Fayiz', FOUNDER);
    await api.createAccount(me);
    const { me: back, token } = await api.logIn(me.accountNumber);
    expect(back).toMatchObject({ id: me.id, name: 'Fayiz', accountNumber: me.accountNumber });
    await api.updateAccount(token, { ...back, backedUpAt: '2026-12-24' });
    expect((await api.logIn(me.accountNumber)).me.backedUpAt).toBe('2026-12-24');
    await fails(api.logIn(generateAccountNumber(bytes)), 'not_found');
  });

  it('shares a group with people who join from its link, and nobody else', async () => {
    const fayiz = person('Fayiz', FOUNDER);
    const t1 = (await api.createAccount(fayiz)).token;
    const sara = person('Sara', fayiz.invites[0].code);
    const t2 = (await api.createAccount(sara)).token;

    await api.push(t1, [
      { kind: 'expense', id: 'e1', groupId: 'g1', data: { description: 'Fuel' } },
      { kind: 'group', id: 'g1', groupId: 'g1', data: { name: 'Hatta', members: [{}, {}] } },
    ]);
    expect((await api.pull(t2, 0)).records).toEqual([]);
    await fails(api.push(t2, [{ kind: 'expense', id: 'e2', groupId: 'g1', data: {} }]), 'not_in_group');
    // Can't take over someone else's group by pushing a record with its id.
    await fails(api.push(t2, [{ kind: 'group', id: 'g1', groupId: 'g1', data: { name: 'Mine' } }]), 'not_in_group');

    const { joinToken } = await api.groupLink(t1, 'g1');
    expect(await api.groupPreview('g1', joinToken)).toEqual({ name: 'Hatta', people: 2 });
    await fails(api.joinGroup(t2, 'g1', 'wrong'), 'no_group');

    // Sara pulled before (seq moved on), then joins: she still gets the group's older records.
    const before = await api.pull(t2, 0);
    await api.joinGroup(t2, 'g1', joinToken);
    const first = await api.pull(t2, before.seq);
    expect(first.records.map((r) => r.id).sort()).toEqual(['e1', 'g1']);

    await api.push(t2, [{ kind: 'expense', id: 'e1', groupId: 'g1', data: null }]);
    const next = await api.pull(t1, 0);
    expect(next.records.find((r) => r.id === 'e1')?.data).toBeNull();
    expect((await api.pull(t1, next.seq)).records).toEqual([]);
    await fails(api.pull('bad-token', 0), 'signed_out');
  });
});
