import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { DocumentPreview } from '../review/DocumentPreview';
import { authHeaders } from '../../auth/firebase';
import type { MedicalDocument } from '../../../../../packages/shared/src/medical';
import { data } from './client';
import { useAction } from './hooks';

export function OriginalDocument({ documentId }: { documentId: string }) {
  const [url, setUrl] = useState(''),
    [mime, setMime] = useState(''),
    [filename, setFilename] = useState('medical-document');
  const action = useAction();
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <div className="bean-medical-original">
      <button
        type="button"
        disabled={action.busy}
        onClick={() =>
          void action.run(async () => {
            if (url) {
              setUrl('');
              return;
            }
            const document = await data<MedicalDocument>('documents/' + documentId);
            setFilename(document.originalFilename);
            setMime(document.mimeType);
            const response = await fetch('/api/documents/' + documentId + '/file', {
              headers: await authHeaders(),
            });
            if (!response.ok) throw new Error('Original document is unavailable.');
            setUrl(URL.createObjectURL(await response.blob()));
          }, '')
        }
      >
        <ExternalLink size={15} />
        View original document
      </button>
      {action.feedback}
      {url && (
        <DocumentPreview
          url={url}
          mime={mime}
          filename={filename}
          title="Original medical document"
          onClose={() => setUrl('')}
        />
      )}
    </div>
  );
}
