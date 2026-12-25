import { authHeaders } from '../../auth/firebase';

export async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch('/api/' + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeaders()),
      ...init?.headers,
    },
  });
  const body = (await r.json()) as { data: T; error?: { message: string } };
  if (!r.ok) throw Error(body.error?.message || 'Unable to load this conversation');
  return body.data;
}
