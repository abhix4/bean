import { useEffect, useRef, useState } from 'react';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

/** Page-only rendering of already authenticated bytes; never sends a PDF to a service. */
export function PdfPage({ url, page }: { url: string; page: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  useEffect(() => {
    let disposed = false;
    let destroy: (() => void) | undefined;
    setLoading(true);
    setError('');
    void (async () => {
      const pdfjs = await import('pdfjs-dist');
      if (disposed) return;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const task = pdfjs.getDocument({ url, enableXfa: false, maxImageSize: 10000000 });
      destroy = () => {
        void task.destroy();
      };
      const document = await task.promise;
      if (disposed) return;
      if (page < 1 || page > document.numPages)
        throw new Error('The recorded page is outside this original PDF.');
      const source = await document.getPage(page),
        viewport = source.getViewport({ scale: 1.3 });
      const node = canvas.current;
      if (!node || disposed) return;
      node.width = Math.min(2400, Math.ceil(viewport.width));
      node.height = Math.min(3200, Math.ceil(viewport.height));
      const bounded = source.getViewport({
        scale: 1.3 * Math.min(1, 2400 / viewport.width, 3200 / viewport.height),
      });
      node.width = Math.ceil(bounded.width);
      node.height = Math.ceil(bounded.height);
      await source.render({ canvas: node, viewport: bounded }).promise;
      if (!disposed) setLoading(false);
    })().catch((e) => {
      if (!disposed) {
        setLoading(false);
        setError(e instanceof Error ? e.message : 'PDF preview unavailable.');
      }
    });
    return () => {
      disposed = true;
      destroy?.();
    };
  }, [url, page]);
  return (
    <div className="studio-pdf">
      <p>Original PDF · physical page {page}</p>
      {loading && <p role="status">Rendering original page…</p>}
      {error && (
        <p role="alert">
          {error}{' '}
          <a href={url} download="source.pdf">
            Download original
          </a>
        </p>
      )}
      <canvas
        ref={canvas}
        aria-label={'Original PDF page ' + page}
        data-rendered={!loading && !error}
        hidden={!!error}
      />
    </div>
  );
}
