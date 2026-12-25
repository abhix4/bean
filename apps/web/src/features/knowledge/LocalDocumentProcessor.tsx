import { useEffect, useRef, useState } from 'react';
import { request, post } from '../medical/client';

type Status = { state: string; code?: string | null };
export function LocalDocumentProcessor({
  id,
  state,
  onComplete,
}: {
  id: string;
  state: string;
  onComplete: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function process(resume: boolean) {
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    setProgress('Connecting to local parser…');
    const path = `admin/knowledge/documents/${id}/process`;
    try {
      let status = await request<Status>(path, {
        ...(resume ? {} : post({})),
        signal: controller.signal,
      });
      const deadline = Date.now() + 330000;
      while (['queued', 'extracting'].includes(status.state)) {
        setProgress('Extracting text locally. This may take several minutes…');
        if (Date.now() > deadline)
          throw new Error(
            'Extraction is still running. Use Resume processing to check it later.',
          );
        await new Promise<void>((resolve) => setTimeout(resolve, 2000));
        if (controller.signal.aborted) return;
        status = await request<Status>(path, { signal: controller.signal });
      }
      if (status.code === 'PDF_PAGE_LIMIT')
        throw new Error(
          'Studio can process PDFs with 1–30 pages. Use the durable CLI for larger documents.',
        );
      if (status.state === 'failed')
        throw new Error(
          `Local extraction failed (${status.code ?? 'EXTRACTION_FAILED'}). Check the local parser terminal. Nothing was published.`,
        );
      if (['complete', 'indexing'].includes(status.state)) {
        setProgress('Creating search embeddings and verifying the local index…');
        status = await request<Status>(path + '/finish', {
          ...post({}),
          signal: controller.signal,
        });
      }
      if (status.state !== 'review_required')
        throw new Error(
          `Processing state: ${status.state}. Refresh and inspect this version before continuing.`,
        );
      setProgress(
        'Ready for review. Inspect Chunks, then add review notes and publish explicitly.',
      );
      await onComplete();
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Processing failed.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <article aria-label="Local document processing">
      <h3>Prepare this document for search</h3>
      <p>
        Extract text and create embeddings on this computer. This does not publish the
        document. Supports PDFs up to 10 MiB, 30 pages and 200 chunks; larger sources use
        the durable CLI.
      </p>
      <button
        disabled={busy || !['uploaded', 'draft', 'failed'].includes(state)}
        onClick={() => void process(false)}
      >
        Process locally
      </button>
      <button
        disabled={busy || ['ready', 'retired', 'archived'].includes(state)}
        onClick={() => void process(true)}
      >
        Resume processing
      </button>
      {busy && (
        <button
          onClick={() => {
            active.current?.abort();
            setBusy(false);
            setProgress(
              'Stopped waiting. Local extraction may continue; use Resume processing to check it.',
            );
          }}
        >
          Stop waiting
        </button>
      )}
      {progress && <p role="status">{progress}</p>}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
