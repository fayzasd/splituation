import { type Api, ApiError } from './api';

/**
 * The whole server API as one request handler. Routes:
 *   POST /api/invites/check {code}      POST /api/account {me}        PUT /api/account {me}
 *   POST /api/login {accountNumber}     GET  /api/sync?since=N        POST /api/sync {changes}
 *   GET  /api/groups/link?groupId=      GET  /api/groups/preview?groupId=&t=
 *   POST /api/groups/join {groupId, t}
 */
export async function handle(api: Api, request: Request): Promise<Response> {
  try {
    return json((await route(api, request)) ?? { ok: true });
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: 'server_error' }, 500);
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

async function route(api: Api, request: Request): Promise<unknown> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\//, '').replace(/\/$/, '');
  const q = url.searchParams;
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null;
  const body = async () => {
    try {
      return (await request.json()) as Record<string, any>;
    } catch {
      throw new ApiError(400, 'bad_json');
    }
  };

  switch (`${request.method} ${path}`) {
    case 'GET sync':
      return api.pull(token, Number(q.get('since') ?? 0) || 0);
    case 'GET groups/link':
      return api.groupLink(token, q.get('groupId') ?? '');
    case 'GET groups/preview':
      return api.groupPreview(q.get('groupId') ?? '', q.get('t') ?? '');
    case 'POST invites/check':
      return api.checkInvite(String((await body()).code ?? ''));
    case 'POST account':
      return api.createAccount((await body()).me);
    case 'PUT account':
      return api.updateAccount(token, (await body()).me);
    case 'POST login':
      return api.logIn(String((await body()).accountNumber ?? ''));
    case 'POST sync':
      return api.push(token, (await body()).changes);
    case 'POST groups/join': {
      const b = await body();
      return api.joinGroup(token, String(b.groupId ?? ''), String(b.t ?? ''));
    }
    default:
      throw new ApiError(404, 'no_route');
  }
}
