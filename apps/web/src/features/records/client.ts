import {
  type Kind,
  type HealthRecord,
  type Page,
} from '../../../../../packages/shared/src';
import { authHeaders } from '../../auth/firebase';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch('/api/' + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeaders()),
      ...init?.headers,
    },
  });
  const body = (await r.json()) as { data?: T; error?: string | { message: string } };
  if (!r.ok)
    throw Error(
      typeof body.error === 'string'
        ? body.error
        : body.error?.message || 'Something went wrong',
    );
  return ('data' in body ? body.data : body) as T;
}

async function historyPage(kind: Kind, page = 1): Promise<Page<HealthRecord>> {
  const res = await fetch(`/api/${kind}?limit=100&page=${page}`, {
    headers: await authHeaders(),
  });
  const body = (await res.json()) as Page<HealthRecord> & { error?: { message: string } };
  if (!res.ok) throw Error(body.error?.message || 'Unable to load records');
  return body;
}

export async function allRecords(kind: Kind) {
  const records: HealthRecord[] = [];
  let page = 1;
  for (;;) {
    const result = await historyPage(kind, page++);
    records.push(...result.data);
    if (!result.meta.hasMore) break;
  }
  return records;
}
