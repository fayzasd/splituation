import { normalizeAccountNumber } from '../lib/accountNumber';
import { INVITES_PER_MEMBER, normalizeInviteCode } from '../lib/invites';
import type { Me } from '../store/session';
import { randomToken, sha256 } from './crypto';
import { type Db, ensureSchema } from './db';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

/** The kinds of record that make up a group's shared data. */
export const RECORD_KINDS = ['group', 'expense', 'settlement', 'activity', 'recurring'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export interface RecordChange {
  kind: RecordKind;
  id: string;
  groupId: string;
  /** null deletes it. */
  data: unknown | null;
}

export interface SyncedRecord extends RecordChange {
  seq: number;
}

/** What's saved for a person: everything in Me except the account number itself. */
type Profile = Omit<Me, 'accountNumber'>;

const MAX_CHANGES = 500;
const MAX_RECORD_BYTES = 64 * 1024;

/**
 * Everything the server does, as plain functions over a database, so it can be tested without HTTP.
 * `founderCode` is the one invite that exists before anyone has joined.
 */
export function createApi(db: Db, { founderCode }: { founderCode?: string } = {}) {
  const ready = () => ensureSchema(db);

  const personFor = async (token: string | null | undefined): Promise<string> => {
    if (!token) throw new ApiError(401, 'signed_out');
    await ready();
    const rows = await db.query<{ person_id: string }>('select person_id from sessions where token_hash = $1', [
      await sha256(token),
    ]);
    if (!rows[0]) throw new ApiError(401, 'signed_out');
    return rows[0].person_id;
  };

  const newSession = async (personId: string) => {
    const token = randomToken();
    await db.query('insert into sessions (token_hash, person_id) values ($1, $2)', [await sha256(token), personId]);
    return token;
  };

  /** The founder code is a normal invite row once the server has seen it. */
  const seedFounder = async () => {
    const code = founderCode && normalizeInviteCode(founderCode);
    if (code) await db.query('insert into invites (code) values ($1) on conflict do nothing', [code]);
  };

  const lookupInvite = async (input: string) => {
    const code = normalizeInviteCode(input);
    if (!code) return { ok: false as const, reason: 'malformed' as const };
    await ready();
    await seedFounder();
    const rows = await db.query<{ used_by: string | null; owner: string | null }>(
      `select i.used_by, p.profile->>'name' as owner from invites i left join people p on p.id = i.owner_id
       where i.code = $1`,
      [code],
    );
    if (!rows[0]) return { ok: false as const, reason: 'unknown' as const };
    if (rows[0].used_by) return { ok: false as const, reason: 'used' as const };
    return { ok: true as const, code, invitedBy: rows[0].owner ?? undefined };
  };

  const requireMember = async (personId: string, groupId: string) => {
    const rows = await db.query('select 1 from group_people where group_id = $1 and person_id = $2', [
      groupId,
      personId,
    ]);
    if (!rows[0]) throw new ApiError(403, 'not_in_group');
  };

  const cleanProfile = (me: Me): Profile => {
    const { accountNumber: _drop, ...profile } = me;
    return profile;
  };

  return {
    /** Is this invite real and unused? Doesn't use it up. */
    checkInvite: lookupInvite,

    /** Join with an invite: uses the invite, saves the person and their own invites, returns a session token. */
    async createAccount(me: Me): Promise<{ token: string }> {
      const accountNumber = normalizeAccountNumber(me.accountNumber ?? '');
      if (!accountNumber || !me.id || !me.name?.trim()) throw new ApiError(400, 'bad_account');
      const invite = await lookupInvite(me.joinedWith ?? '');
      if (!invite.ok) throw new ApiError(400, invite.reason);
      const owned = (me.invites ?? []).map((i) => normalizeInviteCode(i.code)).filter((c): c is string => !!c);
      if (owned.length > INVITES_PER_MEMBER) throw new ApiError(400, 'too_many_invites');

      const exists = await db.query('select 1 from people where id = $1', [me.id]);
      if (exists[0]) throw new ApiError(409, 'exists');
      await db.query(
        `insert into people (id, account_hash, profile, joined_with, invited_by) values ($1, $2, $3, $4, $5)`,
        [me.id, await sha256(accountNumber), JSON.stringify(cleanProfile(me)), invite.code, invite.invitedBy ?? null],
      );
      // Claim the invite only if nobody beat us to it; otherwise undo.
      const claimed = await db.query(
        'update invites set used_by = $1, used_at = now() where code = $2 and used_by is null returning code',
        [me.id, invite.code],
      );
      if (!claimed[0]) {
        await db.query('delete from people where id = $1', [me.id]);
        throw new ApiError(400, 'used');
      }
      for (const code of owned)
        await db.query('insert into invites (code, owner_id) values ($1, $2) on conflict do nothing', [code, me.id]);
      return { token: await newSession(me.id) };
    },

    /** Save changes to your own profile (name, invites shared, backed up). */
    async updateAccount(token: string | null, me: Me): Promise<void> {
      const personId = await personFor(token);
      if (me.id !== personId) throw new ApiError(403, 'not_you');
      await db.query('update people set profile = $2, updated_at = now() where id = $1', [
        personId,
        JSON.stringify(cleanProfile(me)),
      ]);
    },

    /** Log in on any device with the 16-digit account number. */
    async logIn(input: string): Promise<{ me: Me; token: string }> {
      const accountNumber = normalizeAccountNumber(input);
      if (!accountNumber) throw new ApiError(400, 'malformed');
      await ready();
      const rows = await db.query<{ id: string; profile: Profile }>(
        'select id, profile from people where account_hash = $1',
        [await sha256(accountNumber)],
      );
      if (!rows[0]) throw new ApiError(404, 'not_found');
      const profile = typeof rows[0].profile === 'string' ? JSON.parse(rows[0].profile) : rows[0].profile;
      return { me: { ...profile, accountNumber }, token: await newSession(rows[0].id) };
    },

    /** Everything in your groups that changed after `since` (0 for everything). */
    async pull(token: string | null, since: number): Promise<{ records: SyncedRecord[]; seq: number }> {
      const personId = await personFor(token);
      const rows = await db.query<{
        kind: RecordKind;
        id: string;
        group_id: string;
        data: unknown;
        deleted: boolean;
        seq: string;
      }>(
        `select r.kind, r.id, r.group_id, r.data, r.deleted, r.seq from records r
         join group_people gp on gp.group_id = r.group_id and gp.person_id = $1
         where r.seq > $2 or gp.joined_seq > $2
         order by r.seq`,
        [personId, since],
      );
      const top = await db.query<{ seq: string }>(
        `select greatest(
           coalesce((select max(r.seq) from records r join group_people gp on gp.group_id = r.group_id and gp.person_id = $1), 0),
           coalesce((select max(joined_seq) from group_people where person_id = $1), 0)) as seq`,
        [personId],
      );
      return {
        records: rows.map((r) => ({
          kind: r.kind,
          id: r.id,
          groupId: r.group_id,
          data: r.deleted ? null : typeof r.data === 'string' ? JSON.parse(r.data) : r.data,
          seq: Number(r.seq),
        })),
        seq: Math.max(since, Number(top[0]?.seq ?? 0)),
      };
    },

    /** Save your changes. A group you create here makes you its first member. Last write wins. */
    async push(token: string | null, changes: RecordChange[]): Promise<{ seq: number }> {
      const personId = await personFor(token);
      if (!Array.isArray(changes) || changes.length > MAX_CHANGES) throw new ApiError(400, 'bad_changes');
      let seq = 0;
      // Groups first, so the records that belong to a new group can find it.
      const ordered = [...changes].sort((a, b) => Number(b.kind === 'group') - Number(a.kind === 'group'));
      for (const c of ordered) {
        if (!RECORD_KINDS.includes(c.kind) || typeof c.id !== 'string' || typeof c.groupId !== 'string')
          throw new ApiError(400, 'bad_change');
        if (c.kind === 'group' && c.id !== c.groupId) throw new ApiError(400, 'bad_change');
        const json = c.data === null ? null : JSON.stringify(c.data);
        if (json && json.length > MAX_RECORD_BYTES) throw new ApiError(413, 'too_big');

        if (c.kind === 'group') {
          const existing = await db.query('select 1 from groups where id = $1', [c.id]);
          if (!existing[0]) {
            if (c.data === null) continue;
            await db.query('insert into groups (id, created_by, join_token) values ($1, $2, $3)', [
              c.id,
              personId,
              randomToken(12),
            ]);
            await db.query(
              "insert into group_people (group_id, person_id, joined_seq) values ($1, $2, nextval('record_seq'))",
              [c.id, personId],
            );
          }
        }
        await requireMember(personId, c.groupId);
        const owner = await db.query<{ group_id: string }>('select group_id from records where kind = $1 and id = $2', [
          c.kind,
          c.id,
        ]);
        if (owner[0] && owner[0].group_id !== c.groupId) throw new ApiError(403, 'wrong_group');
        const saved = await db.query<{ seq: string }>(
          `insert into records (kind, id, group_id, data, deleted, seq, updated_by)
           values ($1, $2, $3, $4, $5, nextval('record_seq'), $6)
           on conflict (kind, id) do update set data = excluded.data, deleted = excluded.deleted,
             seq = excluded.seq, updated_by = excluded.updated_by, updated_at = now()
           returning seq`,
          [c.kind, c.id, c.groupId, json, json === null, personId],
        );
        seq = Math.max(seq, Number(saved[0].seq));
      }
      return { seq };
    },

    /** The link token for a group you're in, to send to friends. */
    async groupLink(token: string | null, groupId: string): Promise<{ joinToken: string }> {
      const personId = await personFor(token);
      await requireMember(personId, groupId);
      const rows = await db.query<{ join_token: string }>('select join_token from groups where id = $1', [groupId]);
      return { joinToken: rows[0].join_token };
    },

    /** What someone opening a group link sees before joining. */
    async groupPreview(groupId: string, joinToken: string): Promise<{ name: string; people: number }> {
      await ready();
      const rows = await db.query<{ data: { name?: string; members?: unknown[] } | string }>(
        `select r.data from groups g join records r on r.kind = 'group' and r.id = g.id
         where g.id = $1 and g.join_token = $2 and not r.deleted`,
        [groupId, joinToken],
      );
      if (!rows[0]) throw new ApiError(404, 'no_group');
      const data = typeof rows[0].data === 'string' ? JSON.parse(rows[0].data) : rows[0].data;
      return { name: data.name ?? 'A group', people: data.members?.length ?? 0 };
    },

    /** Join a group from its link. Then pull to get its data. */
    async joinGroup(token: string | null, groupId: string, joinToken: string): Promise<void> {
      const personId = await personFor(token);
      const rows = await db.query('select 1 from groups where id = $1 and join_token = $2', [groupId, joinToken]);
      if (!rows[0]) throw new ApiError(404, 'no_group');
      await db.query(
        `insert into group_people (group_id, person_id, joined_seq) values ($1, $2, nextval('record_seq'))
         on conflict do nothing`,
        [groupId, personId],
      );
    },
  };
}

export type Api = ReturnType<typeof createApi>;
