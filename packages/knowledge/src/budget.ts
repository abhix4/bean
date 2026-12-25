/** Official allowances checked 2026-12-22. Estimates must be reconciled with account analytics. */
export const quota = {
  vectorStoredDimensions: { limit: 5_000_000, period: 'capacity' },
  vectorQueriedDimensions: { limit: 30_000_000, period: 'month' },
  aiNeurons: { limit: 10_000, period: 'day' },
  aiTokens: { limit: Number.MAX_SAFE_INTEGER, period: 'day' },
  r2Bytes: { limit: 10_000_000_000, period: 'capacity' },
  r2ClassA: { limit: 1_000_000, period: 'month' },
  r2ClassB: { limit: 10_000_000, period: 'month' },
  d1Reads: { limit: 5_000_000, period: 'day' },
  d1Writes: { limit: 100_000, period: 'day' },
  d1Bytes: { limit: 5_000_000_000, period: 'capacity' },
  d1DatabaseBytes: { limit: 500_000_000, period: 'capacity' },
  workerRequests: { limit: 100_000, period: 'day' },
} as const;
export type Metric = keyof typeof quota;
export type Usage = Partial<Record<Metric, number>>;
export interface BudgetState {
  day: string;
  month: string;
  usage: Usage;
  /** Usage elsewhere in the SAME Cloudflare account, including Bean's patient API. */
  baseline: Usage;
  observedAt: string;
  threshold: number;
  reserve: number;
}
export class BudgetPause extends Error {
  metric: string;
  resumeAt: string | null;
  constructor(metric: string, resumeAt: string | null) {
    super(`FREE_TIER_PAUSED:${metric}`);
    this.metric = metric;
    this.resumeAt = resumeAt;
  }
}
export function freshBudget(now = new Date()): BudgetState {
  return {
    day: now.toISOString().slice(0, 10),
    month: now.toISOString().slice(0, 7),
    usage: {},
    baseline: {},
    observedAt: '',
    threshold: 0.8,
    reserve: 0.5,
  };
}
export function reserveBudget(
  state: BudgetState,
  cost: Usage,
  now = new Date(),
): BudgetState {
  if (
    !Number.isFinite(state.threshold) ||
    !Number.isFinite(state.reserve) ||
    state.threshold <= 0 ||
    state.threshold > 0.9 ||
    state.reserve < 0.1 ||
    state.reserve >= state.threshold
  )
    throw new Error('INVALID_BUDGET_HEADROOM');
  // No guessing that unrelated application usage vanished at midnight.
  if (
    !state.observedAt ||
    !Number.isFinite(Date.parse(state.observedAt)) ||
    now.getTime() - Date.parse(state.observedAt) > 24 * 3600000 ||
    Date.parse(state.observedAt) > now.getTime()
  )
    throw new BudgetPause('account_baseline_required', null);
  const next: BudgetState = structuredClone(state);
  const day = now.toISOString().slice(0, 10),
    month = now.toISOString().slice(0, 7);
  for (const metric of Object.keys(quota) as Metric[]) {
    const p = quota[metric].period;
    if ((p === 'day' && state.day !== day) || (p === 'month' && state.month !== month)) {
      // A new provider period needs a new baseline; external app activity may already exist.
      if (state.observedAt.slice(0, p === 'day' ? 10 : 7) !== (p === 'day' ? day : month))
        throw new BudgetPause('account_baseline_required', null);
      next.usage[metric] = 0;
    }
    const amount = cost[metric] ?? 0,
      used = next.usage[metric] ?? 0,
      external = next.baseline[metric] ?? 0;
    if (![amount, used, external].every((v) => Number.isFinite(v) && v >= 0))
      throw new Error('INVALID_USAGE');
    if (
      used + external + amount >
      quota[metric].limit * (next.threshold - next.reserve)
    ) {
      const reset =
        p === 'day'
          ? new Date(
              Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
            )
          : p === 'month'
            ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1))
            : null;
      throw new BudgetPause(metric, reset?.toISOString() ?? null);
    }
    next.usage[metric] = used + amount;
  }
  next.day = day;
  next.month = month;
  return next;
}
export function estimateChunks(
  count: number,
  tokens: number,
  bytes: number,
  dimensions = 768,
): Usage {
  const requests = count * 6 + 30;
  return {
    vectorStoredDimensions: count * dimensions,
    vectorQueriedDimensions: count * dimensions * 3,
    aiTokens: tokens,
    aiNeurons: Math.ceil(tokens * 0.02),
    d1Writes: requests * 40 + count * 24,
    d1Reads: requests * 80 + count * 16,
    d1Bytes: bytes * 6,
    d1DatabaseBytes: bytes * 6,
    r2Bytes: bytes * 2 + count * dimensions * 24,
    r2ClassA: count * 6 + 20,
    r2ClassB: count * 6 + 20,
    workerRequests: requests,
  };
}
