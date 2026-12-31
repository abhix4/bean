import { APICallError } from 'ai';

const MAX_RETRIES = 3;
const MAX_RETRY_WAIT_MS = 60000;

function retryDelayMs(error: APICallError, attempt: number) {
  const headers = error.responseHeaders ?? {};
  const key = Object.keys(headers).find((name) => name.toLowerCase() === 'retry-after');
  const raw = key ? headers[key] : undefined;
  if (raw) {
    if (/^\d+(?:\.\d+)?$/.test(raw.trim())) return Number(raw) * 1000;
    const date = Date.parse(raw);
    if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  }
  return Math.min(5000 * 2 ** attempt, MAX_RETRY_WAIT_MS);
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? new Error('ABORTED'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new Error('ABORTED'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function withRateLimitRetry<T>(
  operation: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try {
      return await operation();
    } catch (error) {
      const status = APICallError.isInstance(error) ? error.statusCode : undefined;
      if (
        !APICallError.isInstance(error) ||
        status === undefined ||
        !(status === 408 || status === 429 || status >= 500) ||
        attempt >= MAX_RETRIES
      )
        throw error;
      const delay = retryDelayMs(error, attempt);
      if (!Number.isFinite(delay) || delay > MAX_RETRY_WAIT_MS) throw error;
      await wait(delay, signal);
    }
  }
}
