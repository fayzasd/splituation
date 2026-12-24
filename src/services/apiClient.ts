export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    code: string,
  ) {
    super(code);
  }
}

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/** A small JSON client. Network failures throw 'offline'; server errors throw their error code. */
export function createApiClient({
  base,
  token,
  fetcher = (i, init) => fetch(i, init),
}: {
  base: () => string;
  token: () => Promise<string | null>;
  fetcher?: Fetch;
}) {
  const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const t = await token();
    let res: Response;
    try {
      res = await fetcher(`${base()}/api/${path}`, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(t ? { authorization: `Bearer ${t}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiRequestError(0, 'offline');
    }
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new ApiRequestError(res.status, data.error ?? 'server_error');
    return data as T;
  };
  return {
    get: <T>(path: string) => call<T>('GET', path),
    post: <T>(path: string, body: unknown) => call<T>('POST', path, body),
    put: <T>(path: string, body: unknown) => call<T>('PUT', path, body),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
