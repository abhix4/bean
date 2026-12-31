import { useEffect, useState } from 'react';
import { request } from './client';

function loadOne<T>(path: string, signal: AbortSignal) {
  return request<T>(path, { signal });
}

export function useLoad<T>(
  path: string | null,
  version = 0,
  load: (path: string, signal: AbortSignal) => Promise<T> = loadOne,
) {
  const [snapshot, setSnapshot] = useState<{ path: string; value: T } | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    load(path, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setSnapshot({ path, value });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError((e as Error).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, version, nonce, load]);
  return {
    result: snapshot?.path === path ? snapshot.value : null,
    error,
    loading,
    reload: () => setNonce((v) => v + 1),
  };
}

export function useAction(onDone?: () => void) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [success, setSuccess] = useState('');
  const run = async (action: () => Promise<void>, message = 'Saved.') => {
    if (busy) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await action();
      setSuccess(message);
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return {
    busy,
    run,
    feedback: (
      <>
        {error && (
          <p role="alert" className="bean-medical-error">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="bean-medical-success">
            {success}
          </p>
        )}
      </>
    ),
  };
}
