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
    error?: {
      code?: string;
      message?: string;
      referenceId?: string;
      stage?: string;
      details?: { path?: (string | number)[]; message?: string }[];
    };
  };
  if (!response.ok)
    throw new Error(
      (body.error?.message ?? 'Unable to complete this request.') +
        (body.error?.details?.length
          ? ' ' +
            body.error.details
              .map(
                (issue) =>
                  `${issue.path?.join('.') ?? 'field'}: ${issue.message ?? 'Invalid value'}`,
              )
              .join('; ')
          : '') +
        (body.error?.stage ? ` Step: ${body.error.stage}.` : '') +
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
