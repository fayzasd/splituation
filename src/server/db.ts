/** A Postgres connection the server code talks to: Neon in production, PGlite in tests. */
export interface Db {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
}

export const SCHEMA = `
create sequence if not exists record_seq;

create table if not exists people (
  id text primary key,
  account_hash text not null unique,
  profile jsonb not null,
  joined_with text,
  invited_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  person_id text not null references people(id),
  created_at timestamptz not null default now()
);

create table if not exists invites (
  code text primary key,
  owner_id text references people(id),
  used_by text references people(id),
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists groups (
  id text primary key,
  created_by text not null references people(id),
  join_token text not null,
  created_at timestamptz not null default now()
);

create table if not exists group_people (
  group_id text not null references groups(id),
  person_id text not null references people(id),
  joined_seq bigint not null,
  primary key (group_id, person_id)
);

create table if not exists records (
  kind text not null,
  id text not null,
  group_id text not null references groups(id),
  data jsonb,
  deleted boolean not null default false,
  seq bigint not null,
  updated_by text references people(id),
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);
create index if not exists records_group_seq on records (group_id, seq);
`;

let ready: Promise<void> | undefined;

/** Create the tables once per server process. Safe to run against a database that has them. */
export function ensureSchema(db: Db): Promise<void> {
  ready ??= (async () => {
    for (const statement of SCHEMA.split(';')
      .map((s) => s.trim())
      .filter(Boolean))
      await db.query(statement);
  })().catch((e) => {
    ready = undefined;
    throw e;
  });
  return ready;
}

/** For tests that make a fresh database each time. */
export function resetSchemaCache() {
  ready = undefined;
}
