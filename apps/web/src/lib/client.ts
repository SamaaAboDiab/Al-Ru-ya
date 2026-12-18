import type { ApiResponse } from '@ruya/shared';

export type ClientResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; fields?: Record<string, string> };

export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Browser-side API call through the same-origin /api rewrite. A Blob (an image) is sent as-is. */
export async function apiRequest<T>(
  method: Method,
  path: string,
  body?: unknown,
  options: { keepalive?: boolean } = {},
): Promise<ClientResult<T>> {
  let res: Response;
  try {
    const isFile = body instanceof Blob;
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'content-type': isFile ? body.type : 'application/json' },
      body: body === undefined ? undefined : isFile ? body : JSON.stringify(body),
      credentials: 'same-origin',
      keepalive: options.keepalive,
    });
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
  if (res.status === 204) return { ok: true, data: undefined as T };
  try {
    const json = (await res.json()) as ApiResponse<T>;
    return json.success
      ? { ok: true, data: json.data }
      : { ok: false, code: json.error.code, fields: json.error.fields };
  } catch {
    return { ok: false, code: 'INTERNAL' };
  }
}

export const apiPost = <T>(path: string, body?: unknown) => apiRequest<T>('POST', path, body);
export const apiPostKeepalive = <T>(path: string, body?: unknown) =>
  apiRequest<T>('POST', path, body, { keepalive: true });
export const apiGet = <T>(path: string) => apiRequest<T>('GET', path);
