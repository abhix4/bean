import { useEffect, useState } from 'react';
import { request } from './client';

export function useLoad<T>(path: string, version = 0) {
  const [result, setResult] = useState<T | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    request<T>(path)
      .then((value) => {
        if (alive) setResult(value);
      })
      .catch((e) => {
        if (alive) setError((e as Error).message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [path, version, nonce]);
  return { result, error, loading, reload: () => setNonce((v) => v + 1) };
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
