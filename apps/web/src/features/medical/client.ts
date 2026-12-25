import { authHeaders } from '../../auth/firebase';
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch('/api/' + path, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(await authHeaders()),
      ...init?.headers,
    },
  });
  const body = (await response.json()) as {
    error?: { message?: string; referenceId?: string };
  };
  if (!response.ok)
    throw new Error(
      (body.error?.message ?? 'Unable to complete this request.') +
        (body.error?.referenceId ? ` Reference: ${body.error.referenceId}.` : ''),
    );
  return body as T;
}
export async function data<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request<{ data: T }>(path, init)).data;
}
export type List<T> = {
  data: T[];
  meta: { page: number; limit: number; hasMore: boolean; total?: number };
};
export const post = (value: unknown) => ({ method: 'POST', body: JSON.stringify(value) });
export const patch = (value: unknown) => ({
  method: 'PATCH',
  body: JSON.stringify(value),
});
