import { neon } from '@neondatabase/serverless';

import { type Api, ApiError, createApi } from './api';
import type { Db } from './db';
import { handle } from './routes';

// Kept on globalThis: the dev server can load this module afresh for each request.
const cache = globalThis as { __splituationApi?: Promise<Api> };

/**
 * The API over Neon, made once per server process from DATABASE_URL and FOUNDER_CODE.
 * For trying it locally without Neon, DATABASE_URL=pglite:memory runs an in-memory Postgres
 * (loaded at runtime so it never ends up in the deployed bundle).
 */
function serverApi(): Promise<Api> {
  cache.__splituationApi ??= (async () => {
    const url = process.env.DATABASE_URL;
    if (!url) throw new ApiError(500, 'no_database');
    let db: Db;
    if (url.startsWith('pglite:')) {
      const load = new Function('m', 'return import(m)') as (m: string) => Promise<any>;
      const { PGlite } = await load('@electric-sql/pglite');
      const pg = new PGlite();
      db = { query: async (text, params) => (await pg.query(text, params)).rows };
    } else {
      const sql = neon(url);
      db = { query: (text, params) => sql.query(text, params ?? []) as never };
    }
    return createApi(db, { founderCode: process.env.FOUNDER_CODE });
  })();
  return cache.__splituationApi;
}

export async function handleRequest(request: Request): Promise<Response> {
  try {
    return await handle(await serverApi(), request);
  } catch (e) {
    const code = e instanceof ApiError ? e.code : 'server_error';
    return new Response(JSON.stringify({ error: code }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
  }
}
