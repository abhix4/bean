import { authHeaders } from './auth/firebase';

export class ApiError extends Error {
  constructor(
    public code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

type ErrorDetail = {
  code?: string;
  message?: string;
  referenceId?: string;
  stage?: string;
  details?: { path?: (string | number)[]; message?: string }[];
};

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  const auth = await authHeaders();
  if (auth.Authorization) headers.set('Authorization', auth.Authorization);
  const response = await fetch('/api/' + path, { ...init, headers, cache: 'no-store' });
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    // Proxies can return HTML or plain text. Never display raw response content.
    throw new ApiError(undefined, 'The server response could not be read. Please retry.');
  }
  if (!body || typeof body !== 'object')
    throw new ApiError(undefined, 'The server response could not be read. Please retry.');
  if (response.ok) return body as T;
  const error = (body as { error?: ErrorDetail | string } | null)?.error;
  if (typeof error === 'string') throw new ApiError(undefined, error);
  const details = Array.isArray(error?.details)
    ? error.details
        .map(
          (issue) =>
            (issue.path?.join('.') || 'field') +
            ': ' +
            (issue.message || 'Invalid value'),
        )
        .join('; ')
    : '';
  throw new ApiError(
    error?.code,
    [
      error?.message || 'Unable to complete this request.',
      details,
      error?.stage && 'Step: ' + error.stage + '.',
      error?.referenceId && 'Reference: ' + error.referenceId + '.',
    ]
      .filter(Boolean)
      .join(' '),
  );
}

export async function data<T>(path: string, init?: RequestInit): Promise<T> {
  const body = await request<{ data: T }>(path, init);
  if (!('data' in body))
    throw new ApiError(undefined, 'The server response could not be read. Please retry.');
  return body.data;
}

export async function allPages<T>(path: string, signal: AbortSignal) {
  const rows: T[] = [];
  const separator = path.includes('?') ? '&' : '?';
  for (let page = 1; ; page++) {
    const result = await request<{ data: T[]; meta: { hasMore: boolean } }>(
      `${path}${separator}limit=100&page=${page}`,
      { signal },
    );
    if (
      !Array.isArray(result.data) ||
      typeof result.meta?.hasMore !== 'boolean' ||
      (result.meta.hasMore && !result.data.length)
    )
      throw new ApiError(undefined, 'The records list could not be read. Please retry.');
    rows.push(...result.data);
    if (!result.meta.hasMore) return rows;
  }
}
