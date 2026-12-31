import { SearchSelect } from '../../ui/SearchPicker';
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  documentTypes,
  type MedicalDocument,
} from '../../../../../packages/shared/src/medical';
import { data, post, patch } from './client';
import { useLoad, useAction } from './hooks';
import { documentLabel } from './labels';
import { Loading } from './MedicalStates';
import { OriginalDocument } from './OriginalDocument';

export function DocumentDetail({
  id,
  back,
  onPrescription,
  onOpenLabs,
}: {
  id: string;
  back: () => void;
  onPrescription: (id: string) => void;
  onOpenLabs: (id: string) => void;
}) {
  const load = useLoad<{ data: MedicalDocument }>('documents/' + id),
    action = useAction(load.reload);
  const [consent, setConsent] = useState(false),
    [password, setPassword] = useState(''),
    [deleting, setDeleting] = useState(false);
  const doc = load.result?.data;
  const needsType =
    !!doc?.classification &&
    !doc.typeConfirmed &&
    (doc.documentType === 'unknown' || doc.classification.requiresClarification);
  const pollingIntervalMs = 3000;
  const maxPollingAttempts = 600;
  const reading = useRef<AbortController | null>(null);
  useEffect(() => () => reading.current?.abort(), [id]);
  const waitForDocument = async (
    signal: AbortSignal,
    finished: (value: MedicalDocument) => boolean,
  ): Promise<MedicalDocument> => {
    for (let attempt = 0; attempt < maxPollingAttempts; attempt++) {
      signal.throwIfAborted();
      const current = await data<MedicalDocument>('documents/' + id, { signal });
      if (finished(current)) return current;
      await new Promise((resolve) => setTimeout(resolve, pollingIntervalMs));
    }
    throw new Error('Reading is still running. Refresh the document to check progress.');
  };
  const read = async () => {
    if (!doc || !consent) return;
    const controller = new AbortController();
    const { signal } = controller;
    reading.current = controller;
    try {
      let current = doc;
      const input = { consent: true, ...(password ? { password } : {}) };
      if (current.documentType === 'unknown') {
        const classified = await data<{ document: MedicalDocument }>(
          'documents/' + id + '/classify',
          { ...post(input), signal },
        );
        current = classified.document;
        if (current.reportStatus === 'processing')
          current = await waitForDocument(
            signal,
            (value) => value.reportStatus !== 'processing',
          );
        if (current.reportStatus === 'failed')
          throw new Error('The document could not be identified. Please retry.');
        if (current.classification?.requiresClarification && !current.typeConfirmed)
          return;
      }
      if (current.documentType === 'prescription') {
        const result = await data<{
          document: MedicalDocument;
          prescriptionId: string | null;
        }>('documents/' + id + '/extract', { ...post(input), signal });
        let finished = result.document;
        if (!result.prescriptionId)
          finished = await waitForDocument(
            signal,
            (value) => !!value.prescriptionId || value.reportStatus !== 'processing',
          );
        if (!finished.prescriptionId)
          throw new Error('The prescription could not be read. Please retry.');
        if (!signal.aborted) onPrescription(finished.prescriptionId);
      } else if (current.documentType === 'laboratory_report') {
        const result = await data<{ document: MedicalDocument }>(
          'documents/' + id + '/extract',
          { ...post(input), signal },
        );
        let finished = result.document;
        if (finished.reportStatus === 'processing')
          finished = await waitForDocument(
            signal,
            (value) => value.reportStatus !== 'processing',
          );
        if (finished.reportStatus === 'failed')
          throw new Error('The laboratory report could not be read. Please retry.');
        if (!signal.aborted) onOpenLabs(id);
      }
    } finally {
      reading.current = null;
      setPassword('');
    }
  };
  const typeEditor = doc && (
    <form
      key={doc.revision}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void action.run(async () => {
          await data(
            'documents/' + id,
            patch({ documentType: f.get('type'), revision: doc.revision }),
          );
        }, 'Document type saved.');
      }}
    >
      <div>
        What kind of document is this?
        <SearchSelect
          label="Correct document type"
          name="type"
          defaultValue={doc.documentType}
          options={documentTypes.map((value) => ({ value, label: documentLabel(value) }))}
        />
      </div>
      <button disabled={action.busy}>Save document type</button>
    </form>
  );
  return (
    <>
      <button className="bean-medical-back" onClick={back}>
        <ArrowLeft size={15} />
        My documents
      </button>
      <Loading state={load} />
      {doc && (
        <>
          <h2>{doc.originalFilename}</h2>
          <p>
            {doc.documentType === 'unknown'
              ? 'Ready to read'
              : documentLabel(doc.documentType)}
            {!doc.typeConfirmed && doc.documentType !== 'unknown' ? ' · Suggested' : ''}
          </p>
          <OriginalDocument documentId={id} />
          {needsType && (
            <div className="bean-medical-card">
              <h3>One quick question</h3>
              <p>Choose a document type so we can continue.</p>
              {typeEditor}
            </div>
          )}
          {doc.prescriptionId ? (
            <button
              className="bean-medical-primary"
              onClick={() => onPrescription(doc.prescriptionId!)}
            >
              Review prescription
            </button>
          ) : doc.documentType === 'laboratory_report' &&
            ['review_required', 'completed'].includes(doc.reportStatus) ? (
            <button className="bean-medical-primary" onClick={() => onOpenLabs(id)}>
              Review lab results
            </button>
          ) : (
            ['unknown', 'prescription', 'laboratory_report'].includes(
              doc.documentType,
            ) && (
              <div className="bean-read-document">
                <h3>Let Bean read it for you</h3>
                <p>You’ll check the results before anything is added to your records.</p>
                <label className="bean-medical-check">
                  <input
                    type="checkbox"
                    disabled={action.busy}
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  Allow {doc.processingProvider || 'the selected AI provider'} to read
                  this document.
                </label>
                <button
                  className="bean-medical-primary"
                  disabled={
                    action.busy ||
                    !consent ||
                    needsType ||
                    doc.reportStatus === 'processing'
                  }
                  onClick={() => void action.run(read, 'Ready to review.')}
                >
                  {action.busy ? 'Reading document…' : 'Read document'}
                </button>
              </div>
            )
          )}
          {doc.reportStatus === 'processing' && (
            <p role="status">Reading your document… You can refresh to check progress.</p>
          )}
          {action.feedback}
          <details className="bean-medical-card">
            <summary>Document details</summary>
            {!needsType && typeEditor}
            <label>
              PDF password, if needed
              <input
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <small>Used for this request only. Never saved.</small>
            {doc.classification && (
              <details>
                <summary>How the document was identified</summary>
                <p>{doc.classification.evidence}</p>
                {doc.classification.pages.map((range, i) => (
                  <p key={i}>
                    Pages {range.from}–{range.to}: {documentLabel(range.type)}
                    <br />
                    <q>{range.evidence}</q>
                  </p>
                ))}
                {doc.classification.warnings.map((warning, i) => (
                  <p key={i}>{warning}</p>
                ))}
              </details>
            )}
            <button disabled={action.busy} onClick={load.reload}>
              Refresh document
            </button>
            {deleting ? (
              <div
                className="bean-medical-card"
                role="group"
                aria-label="Confirm original deletion"
              >
                <h3>Delete this file?</h3>
                <p>
                  Saved records will stay. Unreviewed items cannot be added after the file
                  is deleted.
                </p>
                <div className="bean-medical-actions">
                  <button disabled={action.busy} onClick={() => setDeleting(false)}>
                    Cancel
                  </button>
                  <button
                    className="bean-medical-danger"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        await data('documents/' + id, { method: 'DELETE' });
                        back();
                      }, 'File deleted.')
                    }
                  >
                    Delete original
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="bean-medical-danger"
                disabled={action.busy}
                onClick={() => setDeleting(true)}
              >
                Delete original document
              </button>
            )}
          </details>
        </>
      )}
    </>
  );
}
