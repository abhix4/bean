import { authHeaders } from '../../auth/firebase';

export class ReportRequestError extends Error {
  constructor(
    public code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}

export const needsPassword = (e: unknown) =>
  e instanceof ReportRequestError &&
  ['PDF_PASSWORD_REQUIRED', 'PDF_PASSWORD_INCORRECT'].includes(e.code || '');

export async function request<T>(path: string, init?: RequestInit) {
  const r = await fetch('/api/' + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeaders()),
      ...init?.headers,
    },
  });
  const body = (await r.json()) as {
    data: T;
    error?: { code?: string; message: string; referenceId?: string };
  };
  if (!r.ok)
    throw new ReportRequestError(
      body.error?.code,
      (body.error?.message || 'The report request failed. Please retry.') +
        (body.error?.referenceId ? ` Reference: ${body.error.referenceId}.` : ''),
    );
  return body.data;
}
