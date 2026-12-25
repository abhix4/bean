import { useEffect, useRef } from 'react';
import { Download, X } from 'lucide-react';

export function DocumentPreview({
  url,
  mime,
  filename,
  title,
  page = 1,
  onClose,
}: {
  url: string;
  mime: string;
  filename: string;
  title: string;
  page?: number;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="bean-document-preview"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <div>
          <strong>Compare with original</strong>
          <span>
            {filename} · page {page}
          </span>
        </div>
        <button type="button" aria-label="Close original" onClick={onClose}>
          <X size={20} />
        </button>
      </header>
      <div className="bean-document-preview-content">
        {mime === 'application/pdf' ? (
          <iframe
            title={title}
            sandbox="allow-same-origin"
            src={`${url}#page=${page}&view=FitH`}
          />
        ) : (
          <img src={url} alt={title} />
        )}
      </div>
      <footer>
        <span>Check values, units and dates against this document.</span>
        <a href={url} download={filename}>
          <Download size={15} />
          Download original
        </a>
      </footer>
    </dialog>
  );
}
