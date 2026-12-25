import { MedicineAnalytics } from './MedicineAnalytics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  FileText,
  Plus,
  Check,
  Pill,
  CalendarDays,
  Clock,
  ExternalLink,
  X,
} from 'lucide-react';
import { DocumentPreview } from '../review/DocumentPreview';
import { ReviewProgress } from '../review/ReviewProgress';
import { authHeaders } from '../../auth/firebase';
import {
  documentTypes,
  medicationFieldsSchema,
  type DocumentType,
  type MedicalDocument,
  type MedicalRecord,
  type PrescriptionDetail,
  type PrescriptionItem,
  type MedicationFields,
  type TimelineEntry,
} from '../../../../../packages/shared/src/medical';
import { data, request, post, patch, type List } from './client';
export type MedicalView =
  'documents' | 'prescriptions' | 'medications' | 'timeline' | 'care';
const label = (value: string) =>
  value.replaceAll('_', ' ').replace(/^./, (v) => v.toUpperCase());
const documentLabel = (value: DocumentType) =>
  ({
    laboratory_report: 'Lab report',
    prescription: 'Prescription',
    biopsy_report: 'Biopsy report',
    consultation_note: 'Doctor’s note',
    discharge_summary: 'Discharge summary',
    other: 'Other document',
    unknown: 'Not sure — identify it for me',
  })[value];
const names: Record<string, string> = {
  documentedAction: 'Explicitly documented action',
  originalMedicationName: 'Medication name',
  brandName: 'Brand name',
  genericName: 'Generic name (only if stated)',
  strength: 'Strength',
  strengthUnit: 'Strength unit',
  dosageAmount: 'Dosage amount',
  dosageUnit: 'Dosage unit',
  route: 'Route',
  frequency: 'Frequency as written',
  timing: 'Timing',
  foodInstructions: 'Food instructions',
  duration: 'Prescribed duration',
  startDate: 'Start date',
  endDate: 'End date',
  asNeededInstructions: 'As-needed instructions',
  taperingInstructions: 'Tapering instructions',
  originalInstructions: 'Original instructions',
};
function useLoad<T>(path: string, version = 0) {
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
function useAction(onDone?: () => void) {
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
function Loading({
  state,
}: {
  state: { loading: boolean; error: string; reload: () => void };
}) {
  return (
    <>
      {state.loading && (
        <p role="status" className="bean-medical-muted">
          Loading your records…
        </p>
      )}
      {state.error && (
        <div role="alert" className="bean-medical-error">
          {state.error}
          <button onClick={state.reload}>Try again</button>
        </div>
      )}
    </>
  );
}
function Pages({
  page,
  setPage,
  hasMore,
}: {
  page: number;
  setPage: (p: number) => void;
  hasMore: boolean;
}) {
  if (page === 1 && !hasMore) return null;
  return (
    <div className="bean-medical-pages">
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <span>Page {page}</span>
      <button disabled={!hasMore} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="bean-medical-empty">
      <FileText size={26} />
      <p>{children}</p>
    </div>
  );
}
export function MedicalSection({
  view,
  onOpenLabs,
  onChanged,
  onAskBean,
  timezone,
}: {
  timezone: string;
  onAskBean: () => void;
  view: MedicalView;
  onOpenLabs: (id: string) => void;
  onChanged: () => void;
}) {
  const [prescriptionId, setPrescriptionId] = useState<string | null>(null);
  return (
    <div className="bean-medical" key={view}>
      {prescriptionId ? (
        <PrescriptionReview
          id={prescriptionId}
          back={() => setPrescriptionId(null)}
          onChanged={onChanged}
        />
      ) : view === 'documents' ? (
        <Documents onPrescription={setPrescriptionId} onOpenLabs={onOpenLabs} />
      ) : view === 'prescriptions' ? (
        <Prescriptions onOpen={setPrescriptionId} />
      ) : view === 'medications' ? (
        <Medications onChanged={onChanged} onAskBean={onAskBean} timezone={timezone} />
      ) : view === 'care' ? (
        <Care />
      ) : (
        <Timeline />
      )}
    </div>
  );
}
function Original({ documentId }: { documentId: string }) {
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
function Documents({
  onPrescription,
  onOpenLabs,
}: {
  onPrescription: (id: string) => void;
  onOpenLabs: (id: string) => void;
}) {
  const [page, setPage] = useState(1),
    [selected, setSelected] = useState<string | null>(null),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all');
  const list = useLoad<List<MedicalDocument> & { config: { realDataEnabled: boolean } }>(
      'documents?limit=20&page=' + page,
    ),
    action = useAction(list.reload);
  const [file, setFile] = useState<File | null>(null),
    [type, setType] = useState<DocumentType>('unknown'),
    [synthetic, setSynthetic] = useState(false),
    [password, setPassword] = useState('');
  if (selected)
    return (
      <DocumentDetail
        id={selected}
        back={() => {
          setSelected(null);
          list.reload();
        }}
        onPrescription={onPrescription}
        onOpenLabs={onOpenLabs}
      />
    );
  return (
    <>
      <div className="bean-medical-heading">
        <span>
          <FileText size={20} />
        </span>
        <div>
          <h2>Documents</h2>
          <p>Your reports, prescriptions &amp; notes.</p>
        </div>
      </div>
      <div className="exact-upload-intro">
        <FileText size={24} />
        <div>
          <h3>Upload lab report or prescription</h3>
          <p>
            PDF or photo (JPG, PNG). Extracted items stay as drafts until you approve
            them.
          </p>
        </div>
      </div>
      <details className="bean-document-upload">
        <summary>
          <Plus size={16} />
          Add document
        </summary>
        <form
          className="bean-medical-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (!file) return;
            void action.run(async () => {
              const form = new FormData();
              form.set('file', file);
              form.set('dataClass', synthetic ? 'synthetic' : 'real');
              form.set('documentType', type);
              if (password) form.set('password', password);
              try {
                const result = await request<{
                  data: MedicalDocument;
                  duplicate: boolean;
                }>('documents', { method: 'POST', body: form });
                setSelected(result.data.id);
                setFile(null);
              } finally {
                setPassword('');
              }
            }, 'Document uploaded.');
          }}
        >
          <h3>Choose a file</h3>
          <p>Upload a PDF or photo. Your file stays private.</p>
          <label>
            Choose medical document
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              required
              disabled={action.busy}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPassword('');
              }}
            />
          </label>
          <details>
            <summary>Document options</summary>
            <label>
              Document type
              <select
                aria-label="Document type"
                value={type}
                onChange={(e) => setType(e.target.value as DocumentType)}
              >
                {documentTypes.map((t) => (
                  <option key={t} value={t}>
                    {documentLabel(t)}
                  </option>
                ))}
              </select>
            </label>
            <details>
              <summary>PDF opening password, if required</summary>
              <label>
                Opening password
                <input
                  type="password"
                  autoComplete="off"
                  maxLength={1024}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <p>
                Used only to open an authorized document; never saved or sent to the AI
                provider.
              </p>
            </details>
          </details>
          <label className="bean-medical-check">
            <input
              type="checkbox"
              checked={synthetic}
              onChange={(e) => setSynthetic(e.target.checked)}
            />
            This document contains synthetic data.
          </label>
          {!list.result?.config.realDataEnabled && (
            <small>For this preview, use sample documents only.</small>
          )}
          <button
            className="bean-medical-primary"
            disabled={
              action.busy || !file || (!synthetic && !list.result?.config.realDataEnabled)
            }
          >
            <Plus size={16} />
            {action.busy ? 'Uploading…' : 'Upload document'}
          </button>
          {action.feedback}
        </form>
      </details>
      <div className="exact-files-heading">
        <span>Uploaded files</span>
        <span>
          {list.result?.data.length ?? 0} files
          {list.result?.meta.hasMore ? ' on this page' : ''}
        </span>
      </div>
      <label className="stitch-document-search">
        Search documents
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by filename"
        />
      </label>
      <div className="stitch-filter-pills" role="group" aria-label="Document filters">
        {[
          ['all', 'All'],
          ['laboratory_report', 'Lab reports'],
          ['prescription', 'Prescriptions'],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <Loading state={list} />
      {!list.loading &&
        !!list.result?.data.length &&
        !list.result.data.some(
          (doc) =>
            doc.originalFilename.toLowerCase().includes(search.toLowerCase()) &&
            (filter === 'all' || doc.documentType === filter),
        ) && <Empty>No documents match this filter on this page.</Empty>}
      {!list.loading && !list.error && !list.result?.data.length && (
        <Empty>
          No medical documents yet. Upload a prescription or note to get started.
        </Empty>
      )}
      {list.result?.data
        .filter(
          (doc) =>
            doc.originalFilename.toLowerCase().includes(search.toLowerCase()) &&
            (filter === 'all' || doc.documentType === filter),
        )
        .map((doc) => (
          <button
            className="bean-medical-list-card"
            key={doc.id}
            onClick={() => setSelected(doc.id)}
          >
            <FileText size={19} />
            <span>
              <strong>{doc.originalFilename}</strong>
              <small>
                {documentLabel(doc.documentType)}
                {!doc.typeConfirmed && doc.documentType !== 'unknown'
                  ? ' · Suggested'
                  : ''}
                <br />
                {doc.createdAt.slice(0, 10)}
                {doc.prescriptionId
                  ? ' · ' +
                    (doc.reportStatus === 'completed' ? 'Saved' : 'Ready to review')
                  : ''}
              </small>
            </span>
          </button>
        ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
    </>
  );
}
function DocumentDetail({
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
  const waitForDocument = async (
    finished: (value: MedicalDocument) => boolean,
  ): Promise<MedicalDocument> => {
    for (let attempt = 0; attempt < maxPollingAttempts; attempt++) {
      const current = await data<MedicalDocument>('documents/' + id);
      if (finished(current)) return current;
      await new Promise((resolve) => setTimeout(resolve, pollingIntervalMs));
    }
    throw new Error('Reading is still running. Refresh the document to check progress.');
  };
  const read = async () => {
    if (!doc) return;
    try {
      let current = doc;
      const input = { consent: true, ...(password ? { password } : {}) };
      if (current.documentType === 'unknown') {
        const classified = await data<{ document: MedicalDocument }>(
          'documents/' + id + '/classify',
          post(input),
        );
        current = classified.document;
        if (current.reportStatus === 'processing')
          current = await waitForDocument((value) => value.reportStatus !== 'processing');
        if (current.reportStatus === 'failed')
          throw new Error('The document could not be identified. Please retry.');
        if (current.classification?.requiresClarification && !current.typeConfirmed)
          return;
      }
      if (current.documentType === 'prescription') {
        const result = await data<{
          document: MedicalDocument;
          prescriptionId: string | null;
        }>('documents/' + id + '/extract', post(input));
        let finished = result.document;
        if (!result.prescriptionId)
          finished = await waitForDocument(
            (value) => !!value.prescriptionId || value.reportStatus !== 'processing',
          );
        if (!finished.prescriptionId)
          throw new Error('The prescription could not be read. Please retry.');
        onPrescription(finished.prescriptionId);
      } else if (current.documentType === 'laboratory_report') {
        const result = await data<{ document: MedicalDocument }>(
          'documents/' + id + '/extract',
          post(input),
        );
        let finished = result.document;
        if (finished.reportStatus === 'processing')
          finished = await waitForDocument(
            (value) => value.reportStatus !== 'processing',
          );
        if (finished.reportStatus === 'failed')
          throw new Error('The laboratory report could not be read. Please retry.');
        onOpenLabs(id);
      }
    } finally {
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
      <label>
        What kind of document is this?
        <select
          name="type"
          aria-label="Correct document type"
          defaultValue={doc.documentType}
        >
          {documentTypes.map((type) => (
            <option key={type} value={type}>
              {documentLabel(type)}
            </option>
          ))}
        </select>
      </label>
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
          <Original documentId={id} />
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
function Prescriptions({ onOpen }: { onOpen: (id: string) => void }) {
  const [page, setPage] = useState(1),
    list = useLoad<List<PrescriptionDetail>>(
      'prescriptions?includeDrafts=true&limit=20&page=' + page,
    );
  const [comparison, setComparison] = useState<{
      changes: {
        name: string;
        change: string;
        fields: string[];
        before: MedicationFields | null;
        after: MedicationFields;
      }[];
      notListed: string[];
      notice: string;
    } | null>(null),
    action = useAction();
  return (
    <>
      <div className="bean-medical-heading">
        <span>
          <FileText size={20} />
        </span>
        <div>
          <h2>Prescriptions</h2>
          <p>Historical documents, with your review kept intact.</p>
        </div>
      </div>
      <Loading state={list} />
      {!list.loading && !list.result?.data.length && (
        <Empty>
          Upload a prescription in Medical documents, then extract and review it here.
        </Empty>
      )}
      {list.result?.data.map((rx) => (
        <button
          key={rx.id}
          className="bean-medical-list-card"
          onClick={() => onOpen(rx.id)}
        >
          <FileText size={19} />
          <span>
            <strong>{rx.metadata.doctorName ?? 'Prescription'}</strong>
            <small>
              {rx.metadata.prescriptionDate ?? 'Prescription date not recorded'} ·{' '}
              {rx.state === 'confirmed' ? 'User confirmed' : 'Needs review'}
              <br />
              {rx.items.filter((i) => i.confirmed).length} confirmed medication(s)
            </small>
          </span>
        </button>
      ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
      {(list.result?.data.filter((rx) => rx.state === 'confirmed').length ?? 0) >= 2 && (
        <form
          className="bean-medical-card"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action.run(
              async () =>
                setComparison(
                  await data(
                    'prescriptions/compare?left=' +
                      f.get('left') +
                      '&right=' +
                      f.get('right'),
                  ),
                ),
              '',
            );
          }}
        >
          <h3>Compare confirmed prescriptions</h3>
          {['left', 'right'].map((name, i) => (
            <label key={name}>
              {i === 0 ? 'Earlier prescription' : 'Other prescription'}
              <select
                name={name}
                defaultValue={
                  list.result?.data.filter((rx) => rx.state === 'confirmed')[i]?.id
                }
              >
                {list.result?.data
                  .filter((rx) => rx.state === 'confirmed')
                  .map((rx) => (
                    <option key={rx.id} value={rx.id}>
                      {rx.metadata.prescriptionDate ?? 'Undated'} ·{' '}
                      {rx.metadata.doctorName ?? 'Prescription'}
                    </option>
                  ))}
              </select>
            </label>
          ))}
          <button disabled={action.busy}>Compare prescriptions</button>
          {action.feedback}
        </form>
      )}
      {comparison && (
        <div className="bean-medical-card">
          <h3>Recorded differences</h3>
          <p>{comparison.notice}</p>
          {comparison.changes.map((change, i) => (
            <div key={i}>
              <strong>{change.name}</strong>
              <p>
                {label(change.change)}
                {change.fields.length ? ' · ' + change.fields.map(label).join(', ') : ''}
              </p>
              <p>Earlier: {change.before?.originalInstructions ?? 'Not listed'}</p>
              <p>
                Other: {change.after.originalInstructions ?? 'Instructions not recorded'}
              </p>
            </div>
          ))}
          {comparison.notListed.map((name, i) => (
            <p key={i}>{name}: not listed; discontinuation is not inferred.</p>
          ))}
        </div>
      )}
    </>
  );
}
const medicationKeys = Object.keys(names) as (keyof MedicationFields)[];
function ScheduleDays({ value = [0, 1, 2, 3, 4, 5, 6] }: { value?: number[] }) {
  return (
    <div className="bean-schedule-days">
      <span>Repeat on</span>
      <div>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => (
          <label key={day}>
            <input
              type="checkbox"
              name="days"
              value={index}
              defaultChecked={value.includes(index)}
            />
            {day}
          </label>
        ))}
      </div>
    </div>
  );
}
function ScheduleTimes({ value = [] }: { value?: string[] }) {
  const [times, setTimes] = useState(value.length ? value : ['']);
  return (
    <div className="bean-schedule-times">
      {times.map((time, index) => (
        <div key={index}>
          <label>
            Dose time
            <input
              type="time"
              name="times"
              required
              value={time}
              onChange={(e) =>
                setTimes((current) =>
                  current.map((old, i) => (i === index ? e.target.value : old)),
                )
              }
            />
          </label>
          {times.length > 1 && (
            <button
              type="button"
              aria-label={'Remove dose time ' + (index + 1)}
              onClick={() => setTimes((current) => current.filter((_, i) => i !== index))}
            >
              Remove
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        disabled={times.length >= 12}
        onClick={() => setTimes((current) => [...current, ''])}
      >
        Add another time
      </button>
    </div>
  );
}
function BottomSheet({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  children: (requestClose: () => void) => ReactNode;
}) {
  const [closing, setClosing] = useState(false),
    closingRef = useRef(false),
    timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    timer.current = window.setTimeout(onClose, reduced ? 0 : 240);
  };
  return (
    <div
      className={`kidney-log-overlay fixed [inset:0] left-[50%] [transform:translateX(-50%)] w-[min(430px,_100%)] bg-[#263d3055] backdrop-blur-[3px] z-[50] flex items-end ${closing ? 'is-closing' : ''}`}
      onClick={requestClose}
    >
      <section
        className="exact-log-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-[35px] h-[4px] bg-[#d7ddce] rounded-[3px] [margin:auto]" />
        <div
          data-ui="section-heading"
          className="flex items-center justify-between [margin:26px_0_14px] gap-[10px] [&_h2]:!m-0"
        >
          <h2>{title}</h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="grid h-[34px] w-[34px] place-items-center rounded-full !bg-[#f5f5f5] !text-[#626262] !p-0"
          >
            <X size={20} />
          </button>
        </div>
        <p className="text-[#9aa38f] text-[length:var(--type-label)]">{subtitle}</p>
        {children(requestClose)}
      </section>
    </div>
  );
}
function MedicineSheet({
  record,
  blank,
  onClose,
  onSaved,
}: {
  record?: MedicalRecord | null;
  blank: MedicationFields;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    key = useRef(crypto.randomUUID());
  return (
    <BottomSheet
      title={record ? 'Edit medicine' : 'Add a medicine'}
      subtitle={
        record
          ? 'Update the recorded details for this medicine.'
          : 'Enter the details from your prescription.'
      }
      onClose={onClose}
    >
      {(requestClose) => (
        <form
          onChange={() => {
            if (!record) key.current = crypto.randomUUID();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            setBusy(true);
            setError('');
            void (async () => {
              try {
                if (record) {
                  await data('medications/' + record.id, {
                    ...patch({
                      revision: record.revision,
                      medication: readMedication(
                        f,
                        medicationFieldsSchema.parse(
                          Object.fromEntries(
                            [...medicationKeys, 'sourcePage', 'sourceExcerpt'].map(
                              (key) => [key, record.data[key] ?? null],
                            ),
                          ),
                        ),
                      ),
                      reason: 'Medication details edited',
                      confirm: true,
                    }),
                  });
                } else {
                  await data('medications', {
                    ...post({
                      ...readMedication(f, blank),
                      status: f.get('recordStatus'),
                    }),
                    headers: { 'Idempotency-Key': key.current },
                  });
                }
                onSaved();
                requestClose();
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            })();
          }}
        >
          <fieldset disabled={busy}>
            <MedicationFieldsForm
              value={record ? (record.data as MedicationFields) : blank}
            />
            {!record && (
              <label>
                Record status
                <select name="recordStatus" aria-label="Record status">
                  <option value="active">Active</option>
                  <option value="ended">Ended</option>
                  <option value="discontinued">Explicitly discontinued</option>
                </select>
              </label>
            )}
            {error && (
              <p role="alert" className="bean-medical-error">
                {error}
              </p>
            )}
            <button className="bean-medical-primary" type="submit">
              {busy ? 'Saving…' : record ? 'Save changes' : 'Add medication'}
            </button>
          </fieldset>
        </form>
      )}
    </BottomSheet>
  );
}
function MedicationFieldsForm({ value }: { value: MedicationFields }) {
  const field = (key: keyof MedicationFields) => (
    <label key={key}>
      {names[key]}
      {key === 'documentedAction' ? (
        <select
          name={key}
          aria-label="Explicitly documented action"
          defaultValue={value.documentedAction ?? ''}
        >
          <option value="">Not stated</option>
          {['start', 'continue', 'change', 'stop'].map((action) => (
            <option key={action} value={action}>
              {label(action)}
            </option>
          ))}
        </select>
      ) : [
          'originalInstructions',
          'taperingInstructions',
          'asNeededInstructions',
        ].includes(key) ? (
        <textarea name={key} defaultValue={String(value[key] ?? '')} maxLength={2000} />
      ) : (
        <input
          name={key}
          type={key === 'startDate' || key === 'endDate' ? 'date' : 'text'}
          maxLength={2000}
          defaultValue={String(value[key] ?? '')}
        />
      )}
    </label>
  );
  const common: (keyof MedicationFields)[] = [
    'originalMedicationName',
    'originalInstructions',
  ];
  const dose: (keyof MedicationFields)[] = [
    'strength',
    'strengthUnit',
    'dosageAmount',
    'dosageUnit',
    'frequency',
  ];
  return (
    <div className="bean-medical-fields">
      {common.map(field)}
      <details>
        <summary>Dose details</summary>
        {dose.map(field)}
      </details>
      <details>
        <summary>More medication details</summary>
        {medicationKeys
          .filter((key) => !common.includes(key) && !dose.includes(key))
          .map(field)}
      </details>
    </div>
  );
}
function readMedication(form: FormData, original: MedicationFields): MedicationFields {
  return medicationFieldsSchema.parse({
    ...original,
    ...Object.fromEntries(
      medicationKeys.map((key) => [key, String(form.get(key) ?? '').trim() || null]),
    ),
  });
}
function PrescriptionReview({
  id,
  back,
  onChanged,
}: {
  id: string;
  back: () => void;
  onChanged: () => void;
}) {
  const load = useLoad<{ data: PrescriptionDetail }>('prescriptions/' + id),
    rx = load.result?.data,
    action = useAction(() => {
      load.reload();
      onChanged();
    });
  const [tests, setTests] = useState<number[]>([]),
    [editing, setEditing] = useState<string[]>([]),
    [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'approved'>('all'),
    [followUp, setFollowUp] = useState(false),
    [ack, setAck] = useState(false);
  const reviewKey = rx
    ? rx.id +
      ':' +
      rx.revision +
      ':' +
      rx.items.map((item) => item.revision + ':' + item.reviewStatus).join(',')
    : '';
  useEffect(() => setAck(false), [reviewKey]);
  return (
    <section
      className="stitch-review-sheet stitch-prescription-sheet"
      aria-label="Prescription review"
    >
      <button className="bean-medical-back" onClick={back}>
        <ArrowLeft size={15} />
        Back to records
      </button>
      <Loading state={load} />
      {rx && (
        <>
          <div className="stitch-review-heading">
            <h2>Review prescription</h2>
            <span className="stitch-draft-badge">
              {rx.state === 'confirmed' ? 'Saved' : 'Draft'}
            </span>
          </div>
          <p>
            {rx.metadata.prescriptionDate ?? 'Undated'} ·{' '}
            {rx.metadata.doctorName ?? 'Doctor not recorded'}
          </p>
          <p className="bean-review-intro">
            Check each medicine against the original. Nothing is added until you confirm.
          </p>
          <ReviewProgress
            total={rx.items.length}
            reviewed={rx.items.filter((item) => item.reviewStatus !== 'pending').length}
            approved={rx.items.filter((item) => item.reviewStatus === 'accepted').length}
            saved={rx.state === 'confirmed'}
          />
          {rx.documentId ? (
            <Original documentId={rx.documentId} />
          ) : (
            <p>
              Original document deleted. Source excerpts and confirmed history are
              retained.
            </p>
          )}
          <details className="bean-medical-card">
            <summary>Doctor and prescription details</summary>
            <dl>
              {Object.entries(rx.original.metadata)
                .filter(([key]) => key !== 'sourceExcerpt')
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{label(key)}</dt>
                    <dd>
                      {Array.isArray(value)
                        ? value.join('; ')
                        : String(value ?? 'Not recorded')}
                    </dd>
                  </div>
                ))}
            </dl>
            <blockquote>{rx.original.metadata.sourceExcerpt}</blockquote>
            {rx.state === 'draft' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void action.run(async () => {
                    await data(
                      'prescriptions/' + id,
                      patch({
                        revision: rx.revision,
                        corrections: {
                          prescriptionDate: f.get('prescriptionDate') || null,
                          doctorName: f.get('doctorName') || null,
                          followUpDate: f.get('followUpDate') || null,
                          originalInstructions: f.get('originalInstructions') || null,
                        },
                      }),
                    );
                  }, 'Prescription details saved.');
                }}
              >
                <label>
                  Prescription date
                  <input
                    name="prescriptionDate"
                    type="date"
                    defaultValue={rx.metadata.prescriptionDate ?? ''}
                  />
                </label>
                <label>
                  Doctor name
                  <input name="doctorName" defaultValue={rx.metadata.doctorName ?? ''} />
                </label>
                <label>
                  Follow-up date
                  <input
                    name="followUpDate"
                    type="date"
                    defaultValue={rx.metadata.followUpDate ?? ''}
                  />
                </label>
                <label>
                  Prescription instructions
                  <textarea
                    name="originalInstructions"
                    defaultValue={rx.metadata.originalInstructions ?? ''}
                  />
                </label>
                <button disabled={action.busy}>Save prescription details</button>
              </form>
            )}
          </details>
          {!!rx.warnings.length && (
            <details className="bean-medical-card">
              <summary>Other details to check ({rx.warnings.length})</summary>
              {rx.warnings.map((warning, i) => (
                <p key={i}>{warning}</p>
              ))}
            </details>
          )}
          {rx.original.unreadable && (
            <p className="bean-medical-error">
              This document was marked unreadable. Upload a clearer copy before confirming
              records.
            </p>
          )}
          <div className="bean-review-filters" aria-label="Filter medicines">
            {(['all', 'pending', 'approved'] as const).map((value) => (
              <button
                key={value}
                aria-pressed={reviewFilter === value}
                disabled={action.busy || editing.length > 0}
                onClick={() => setReviewFilter(value)}
              >
                {value === 'all'
                  ? 'All medicines'
                  : value === 'pending'
                    ? 'Needs review'
                    : 'Approved'}
                <span>
                  {
                    rx.items.filter(
                      (item) =>
                        value === 'all' ||
                        (value === 'pending'
                          ? item.reviewStatus === 'pending'
                          : item.reviewStatus === 'accepted'),
                    ).length
                  }
                </span>
              </button>
            ))}
          </div>
          {rx.items
            .filter(
              (item) =>
                reviewFilter === 'all' ||
                (reviewFilter === 'pending'
                  ? item.reviewStatus === 'pending'
                  : item.reviewStatus === 'accepted'),
            )
            .map((item) => (
              <div
                key={item.id}
                className="bean-medical-card bean-review-item"
                data-review-state={item.confirmed ? 'saved' : item.reviewStatus}
                data-testid="prescription-item"
              >
                <MedicationReview
                  key={item.id + ':' + item.revision}
                  rx={rx}
                  item={item}
                  onEditing={() => {
                    setEditing((old) =>
                      old.includes(item.id) ? old : [...old, item.id],
                    );
                    setAck(false);
                  }}
                  onSaved={() => {
                    setEditing((old) => old.filter((key) => key !== item.id));
                    load.reload();
                  }}
                />
              </div>
            ))}
          {(!!rx.original.investigations.length || !!rx.metadata.followUpDate) && (
            <details className="bean-medical-card bean-review-extras">
              <summary>Tests & follow-up</summary>
              <div>
                <h3>Recommended tests</h3>
                {!rx.original.investigations.length && (
                  <p>No recommended tests were extracted.</p>
                )}
                {rx.original.investigations.map((test, index) => (
                  <div key={index}>
                    <label className="bean-medical-check">
                      <input
                        type="checkbox"
                        disabled={rx.state !== 'draft'}
                        checked={
                          rx.state === 'confirmed'
                            ? !!rx.confirmation?.investigationIndexes.includes(index)
                            : tests.includes(index)
                        }
                        onChange={(e) => {
                          setTests((current) =>
                            e.target.checked
                              ? [...current, index]
                              : current.filter((v) => v !== index),
                          );
                          setAck(false);
                        }}
                      />
                      {test.originalTestName}
                    </label>
                    <p>
                      {test.recommendedDate ??
                        test.interval ??
                        'No date or interval printed'}
                    </p>
                    <blockquote>
                      Page {test.sourcePage ?? '?'}:{' '}
                      {test.sourceExcerpt ?? 'No evidence extracted'}
                    </blockquote>
                  </div>
                ))}
              </div>
              <div className="bean-medical-card">
                <h3>Follow-up</h3>
                <p>{rx.metadata.followUpDate ?? 'No exact follow-up date recorded.'}</p>
                {rx.metadata.followUpDate && rx.state === 'draft' && (
                  <label className="bean-medical-check">
                    <input
                      type="checkbox"
                      checked={followUp}
                      onChange={(e) => {
                        setFollowUp(e.target.checked);
                        setAck(false);
                      }}
                    />
                    Create the recorded follow-up appointment
                  </label>
                )}
              </div>
            </details>
          )}
          {rx.state === 'draft' ? (
            <div className="bean-review-save" id="document-review-save">
              <div className="bean-review-save-heading">
                <strong>
                  {rx.items.filter((item) => item.reviewStatus === 'accepted').length}{' '}
                  {rx.items.filter((item) => item.reviewStatus === 'accepted').length ===
                  1
                    ? 'medicine'
                    : 'medicines'}{' '}
                  ready to save
                </strong>
                <span>
                  {tests.length} tests{followUp ? ' · 1 follow-up' : ''} selected
                </span>
              </div>
              {!!editing.length && (
                <p role="status">Save your edits before continuing.</p>
              )}
              <label className="bean-medical-check">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                />
                I checked the original and any flagged details. I approve adding these
                records.
              </label>
              <p>
                Only approved medicines and the tests you selected will be added. This
                records your review, not a clinical verification.
              </p>
              <button
                className="bean-medical-primary"
                disabled={
                  action.busy ||
                  editing.length > 0 ||
                  !ack ||
                  rx.original.unreadable ||
                  !rx.documentId ||
                  (!rx.items.some((item) => item.reviewStatus === 'accepted') &&
                    !tests.length &&
                    !followUp)
                }
                onClick={() =>
                  void action.run(async () => {
                    await data(
                      'prescriptions/' + id + '/confirm',
                      post({
                        itemIds: rx.items
                          .filter((item) => item.reviewStatus === 'accepted')
                          .map((item) => item.id),
                        investigationIndexes: tests,
                        confirmFollowUp: followUp,
                        confirm: true,
                        acknowledgeWarnings: true,
                      }),
                    );
                  }, 'Your reviewed records are saved.')
                }
              >
                Save reviewed records
              </button>
            </div>
          ) : (
            <p className="bean-medical-success">
              {rx.state === 'confirmed'
                ? 'Prescription saved. You can find your medicines in Medications.'
                : 'Confirmation is in progress. Refresh to check.'}
            </p>
          )}
          {action.feedback}
        </>
      )}
    </section>
  );
}
function MedicationReview({
  rx,
  item,
  onSaved,
  onEditing,
}: {
  rx: PrescriptionDetail;
  item: PrescriptionItem;
  onSaved: () => void;
  onEditing: () => void;
}) {
  const action = useAction(onSaved),
    [schedule, setSchedule] = useState(!!item.schedule),
    [dirty, setDirty] = useState(false);
  const review: typeof action.run = (fn, message) => {
    onEditing();
    return action.run(fn, message);
  };
  const complex = !!(
    item.original.taperingInstructions || item.original.asNeededInstructions
  );
  return (
    <>
      <h3>{item.effective.originalMedicationName ?? 'Unreadable medication'}</h3>
      <span className="bean-medical-badge">
        {item.confirmed
          ? 'Imported'
          : rx.state === 'confirmed'
            ? 'Not imported'
            : item.reviewStatus === 'accepted'
              ? 'Ready to add'
              : item.reviewStatus === 'rejected'
                ? 'Left out'
                : 'Check this medicine'}
      </span>
      <div className="bean-review-dose">
        <strong>
          {[item.effective.strength, item.effective.strengthUnit]
            .filter(Boolean)
            .join(' ') || 'Strength not stated'}
        </strong>
        <span>
          {[
            item.effective.dosageAmount,
            item.effective.dosageUnit,
            item.effective.frequency,
          ]
            .filter(Boolean)
            .join(' · ') || 'Dose details need checking'}
        </span>
      </div>
      <p>{item.effective.originalInstructions ?? 'Instructions not recorded.'}</p>
      {item.warnings
        .filter((w) => w.blocking)
        .map((w) => (
          <p className="bean-medical-error" key={w.code}>
            {w.message}
          </p>
        ))}
      <details className="bean-review-evidence">
        <summary>
          {item.warnings.length
            ? `${item.warnings.length} details to check`
            : 'Source details'}
        </summary>
        <blockquote>
          Page {item.original.sourcePage ?? '?'}:{' '}
          {item.original.sourceExcerpt ?? 'Source excerpt unavailable'}
        </blockquote>
        {item.warnings
          .filter((w) => !w.blocking)
          .map((w) => (
            <p key={w.code}>{w.message}</p>
          ))}
      </details>
      <details className="bean-review-edit">
        <summary>Edit details</summary>
        <form
          onChange={() => {
            setDirty(true);
            onEditing();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              decision = (e.nativeEvent as SubmitEvent)
                .submitter as HTMLButtonElement | null;
            void review(async () => {
              const fields = readMedication(f, item.effective);
              await data(
                'prescriptions/' + rx.id + '/items/' + item.id,
                patch({
                  revision: item.revision,
                  reviewStatus: decision?.value ?? 'pending',
                  corrections: fields,
                  schedule: schedule
                    ? {
                        times: f.getAll('times').map(String).filter(Boolean),
                        daysOfWeek: f.getAll('days').map((value) => Number(value)),
                        startDate: fields.startDate,
                        endDate: fields.endDate,
                        verified: true,
                      }
                    : null,
                }),
              );
            }, 'Medication review saved.');
          }}
        >
          <fieldset disabled={action.busy || rx.state !== 'draft'}>
            <MedicationFieldsForm value={item.effective} />
            <details>
              <summary>Set dose times (optional)</summary>
              <label className="bean-medical-check">
                <input
                  type="checkbox"
                  checked={schedule}
                  disabled={complex}
                  onChange={(e) => setSchedule(e.target.checked)}
                />
                I verified a fixed schedule against the prescription
              </label>
              {complex && (
                <p>
                  As-needed or tapering instructions remain text; no active schedule is
                  generated.
                </p>
              )}
              {schedule && (
                <>
                  <ScheduleTimes value={item.schedule?.times} />
                  <ScheduleDays value={item.schedule?.daysOfWeek} />
                </>
              )}
            </details>
            <div className="bean-medical-actions">
              <button name="decision" value="pending">
                Save draft
              </button>
              <button name="decision" value="accepted">
                <Check size={14} />
                Looks right
              </button>
              <button name="decision" value="rejected">
                Leave out
              </button>
            </div>
          </fieldset>
        </form>
        <details>
          <summary>Original extracted fields</summary>
          <dl>
            {medicationKeys.map((key) => (
              <div key={key}>
                <dt>{names[key]}</dt>
                <dd>{String(item.original[key] ?? 'Not printed')}</dd>
              </div>
            ))}
          </dl>
        </details>
      </details>
      {rx.state === 'draft' && (
        <div className="bean-medical-actions">
          <button
            className="bean-medical-primary"
            disabled={
              action.busy ||
              dirty ||
              item.reviewStatus === 'accepted' ||
              item.warnings.some((warning) => warning.blocking)
            }
            onClick={() =>
              void review(async () => {
                await data(
                  'prescriptions/' + rx.id + '/items/' + item.id,
                  patch({ revision: item.revision, reviewStatus: 'accepted' }),
                );
              }, 'Ready to add when you save.')
            }
          >
            <Check size={14} />
            {item.reviewStatus === 'accepted' ? 'Approved' : 'Looks right'}
          </button>
          <button
            disabled={action.busy}
            onClick={() =>
              void review(async () => {
                await data(
                  'prescriptions/' + rx.id + '/items/' + item.id,
                  patch({ revision: item.revision, reviewStatus: 'rejected' }),
                );
              }, 'This medicine will be left out.')
            }
          >
            Leave out
          </button>
        </div>
      )}
      {action.feedback}
    </>
  );
}
function Medications({
  onChanged,
  onAskBean,
  timezone,
}: {
  onChanged: () => void;
  onAskBean: () => void;
  timezone: string;
}) {
  const [analyticsCaption, setAnalyticsCaption] = useState('30-day adherence & patterns');
  const [medicineView, setMedicineView] = useState<'today' | 'history' | 'analytics'>(
    'today',
  );
  const [status, setStatus] = useState('active'),
    [page, setPage] = useState(1),
    [date] = useState(new Date().toLocaleDateString('en-CA')),
    [version, setVersion] = useState(0),
    [adding, setAdding] = useState(false),
    [editing, setEditing] = useState<MedicalRecord | null>(null);
  const list = useLoad<List<MedicalRecord>>(
      'medications?limit=20&page=' + page + (status ? '&status=' + status : ''),
      version,
    ),
    schedule = useLoad<
      List<MedicalRecord & { medication: Record<string, unknown> }> & { date: string }
    >('medication-schedules?date=' + date, version);
  const blank = medicationFieldsSchema.parse(
      Object.fromEntries(
        [...medicationKeys, 'sourcePage', 'sourceExcerpt'].map((key) => [key, null]),
      ),
    ),
    saved = () => {
      setVersion((v) => v + 1);
      onChanged();
    };
  return (
    <div className="bean-medicines-page">
      <header className="bean-records-heading">
        <h1>Medicines</h1>
        <p>
          {medicineView === 'analytics'
            ? analyticsCaption
            : 'Your medicines, dose times, and daily tracking.'}
        </p>
      </header>
      <h2 className="sr-only">Medications</h2>
      <div className="stitch-view-tabs" role="tablist" aria-label="Medicine view">
        {(['today', 'history', 'analytics'] as const).map((view) => (
          <button
            key={view}
            role="tab"
            aria-selected={medicineView === view}
            onClick={() => {
              setMedicineView(view);
              setStatus(view === 'today' ? 'active' : '');
              setPage(1);
            }}
          >
            {view === 'today' ? 'Today' : view === 'history' ? 'History' : 'Analytics'}
          </button>
        ))}
      </div>
      {medicineView === 'analytics' ? (
        <MedicineAnalytics
          version={version}
          onAskBean={onAskBean}
          timezone={timezone}
          onRangeChange={setAnalyticsCaption}
        />
      ) : (
        <>
          <div className="bean-medicines-section-heading">
            <h2>{medicineView === 'today' ? 'Today' : 'Your medicines'}</h2>
            {medicineView === 'today' ? (
              <button
                className="bean-medical-primary"
                aria-expanded={adding}
                onClick={() => setAdding(true)}
              >
                <Plus size={16} />
                Add medicine
              </button>
            ) : (
              <label className="bean-medicines-history-filter">
                <span className="sr-only">Medication view</span>
                <select
                  aria-label="Medication view"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All medication history</option>
                  <option value="ended">Ended</option>
                  <option value="discontinued">Explicitly discontinued</option>
                </select>
              </label>
            )}
          </div>
          {adding && (
            <MedicineSheet
              blank={blank}
              onClose={() => setAdding(false)}
              onSaved={saved}
            />
          )}
          {editing && (
            <MedicineSheet
              record={editing}
              blank={blank}
              onClose={() => setEditing(null)}
              onSaved={saved}
            />
          )}
          <Loading state={list} />
          {!list.loading && !list.error && !list.result?.data.length && (
            <div className="bean-medicines-empty">
              <Pill size={30} aria-hidden="true" />
              <h3>
                {status === 'active'
                  ? 'No current medicines yet'
                  : 'No medicines in this view'}
              </h3>
              <p>Add a medicine above or import a reviewed prescription from Records.</p>
            </div>
          )}
          {list.result?.data.map((med) => (
            <MedicationCard
              key={med.id + ':' + med.revision}
              record={med}
              times={
                schedule.result?.data
                  .filter(
                    (row) =>
                      row.data.medicationId === med.id || row.medication.id === med.id,
                  )
                  .flatMap((row) => row.data.times as string[]) ?? []
              }
              onSaved={saved}
              onEdit={() => setEditing(med)}
            />
          ))}
          {list.result && (
            <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
          )}
        </>
      )}
    </div>
  );
}
function MedicationCard({
  record,
  times = [],
  onSaved,
  onEdit,
}: {
  record: MedicalRecord;
  times?: string[];
  onSaved: () => void;
  onEdit: () => void;
}) {
  const action = useAction(onSaved),
    key = useRef(crypto.randomUUID());
  const med = record.data;
  return (
    <div className="bean-medical-card bean-medicine-card" data-testid="medication-card">
      <div className="bean-medicine-card-heading">
        <span className="bean-medicine-icon">
          <Pill size={20} />
        </span>
        <div>
          <h3>
            {String(med.originalMedicationName)}
            {med.strength
              ? ' ' + [med.strength, med.strengthUnit].filter(Boolean).join(' ')
              : ''}
          </h3>
          {Boolean(med.strength || med.strengthUnit) && (
            <span className="bean-medicine-strength">
              {[med.strength, med.strengthUnit].filter(Boolean).join(' ')}
            </span>
          )}
        </div>
        <button
          type="button"
          className="exact-medicine-edit"
          aria-label={'Edit ' + String(med.originalMedicationName)}
          onClick={onEdit}
        >
          Edit
        </button>
        <span className="bean-medical-badge">{String(med.status)}</span>
      </div>
      {(times.length > 0 ||
        Boolean(med.dosageAmount || med.dosageUnit || med.frequency)) && (
        <div className="exact-medicine-meta">
          <span>{times.length ? times.join(' · ') : '—'}</span>
          <i aria-hidden="true">·</i>
          <span>{String(med.frequency ?? '—')}</span>
          <i aria-hidden="true">·</i>
          <span>
            {[med.dosageAmount, med.dosageUnit].filter(Boolean).join(' ') || '—'}
          </span>
        </div>
      )}
      <p className="bean-medicine-instructions">
        {String(med.originalInstructions ?? 'Instructions not recorded.')}
      </p>
      {record.prescriptionId && <small>From your reviewed prescription</small>}
      {med.status === 'active' && (
        <div className="exact-dose-actions">
          {(['taken', 'skipped'] as const).map((status) => (
            <button
              key={status}
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await data('medication-logs', {
                    ...post({
                      medicationId: record.id,
                      status,
                      occurredAt: new Date().toISOString(),
                      scheduledFor: null,
                      notes: '',
                      sideEffects: '',
                    }),
                    headers: { 'Idempotency-Key': key.current },
                  });
                  key.current = crypto.randomUUID();
                }, 'Dose log saved.')
              }
            >
              {status === 'taken' ? 'Mark taken' : 'Skip'}
            </button>
          ))}
        </div>
      )}
      {action.feedback}
    </div>
  );
}
function Care() {
  const [kind, setKind] = useState<'test-orders' | 'appointments'>('test-orders'),
    [page, setPage] = useState(1),
    [version, setVersion] = useState(0),
    key = useRef(crypto.randomUUID());
  const list = useLoad<List<MedicalRecord>>(kind + '?limit=20&page=' + page, version),
    docs = useLoad<List<MedicalDocument>>('documents?limit=100'),
    action = useAction(() => setVersion((v) => v + 1));
  return (
    <>
      <div className="bean-medical-heading">
        <span>
          <CalendarDays size={20} />
        </span>
        <div>
          <h2>Tests & visits</h2>
          <p>Recommendations and follow-ups, as recorded.</p>
        </div>
      </div>
      <label>
        View
        <select
          aria-label="View"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value as typeof kind);
            setPage(1);
          }}
        >
          <option value="test-orders">Recommended tests</option>
          <option value="appointments">Appointments</option>
        </select>
      </label>
      <details className="bean-medical-card">
        <summary>
          Add {kind === 'test-orders' ? 'a recommended test' : 'an appointment'}
        </summary>
        <form
          onChange={() => {
            key.current = crypto.randomUUID();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            void action.run(async () => {
              await data(kind, {
                ...post({
                  title: f.get('title'),
                  date: f.get('date') || null,
                  interval: null,
                  instructions: f.get('instructions'),
                  status: 'pending',
                  completedDocumentId: null,
                }),
                headers: { 'Idempotency-Key': key.current },
              });
              form.reset();
              key.current = crypto.randomUUID();
            }, 'Record added.');
          }}
        >
          <label>
            Title
            <input name="title" required maxLength={300} />
          </label>
          <label>
            Recorded date (optional)
            <input name="date" type="date" />
          </label>
          <label>
            Original instructions
            <textarea name="instructions" maxLength={4000} />
          </label>
          <button disabled={action.busy}>Add record</button>
        </form>
        {action.feedback}
      </details>
      <Loading state={list} />
      {!list.loading && !list.result?.data.length && (
        <Empty>
          No records yet. Confirm recommendations from a prescription or add them
          manually.
        </Empty>
      )}
      {list.result?.data.map((record) => (
        <WorkCard
          key={record.id + ':' + record.revision}
          record={record}
          path={kind}
          documents={docs.result?.data ?? []}
          onSaved={() => setVersion((v) => v + 1)}
        />
      ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
      <details className="bean-medical-card">
        <summary>Add a consultation or treatment event</summary>
        <form
          onChange={() => {
            key.current = crypto.randomUUID();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            void action.run(async () => {
              await data('treatment-events', {
                ...post({
                  title: f.get('title'),
                  date: f.get('date'),
                  notes: f.get('notes'),
                  type: f.get('type'),
                }),
                headers: { 'Idempotency-Key': key.current },
              });
              form.reset();
              key.current = crypto.randomUUID();
            }, 'Event added to your timeline.');
          }}
        >
          <label>
            Event type
            <select aria-label="Event type" name="type">
              <option value="consultation">Consultation</option>
              <option value="treatment">Treatment</option>
              <option value="medication_change">Documented medication change</option>
            </select>
          </label>
          <label>
            Title
            <input name="title" required maxLength={300} />
          </label>
          <label>
            Event date
            <input name="date" type="date" required />
          </label>
          <label>
            Notes
            <textarea name="notes" maxLength={4000} />
          </label>
          <button disabled={action.busy}>Save event</button>
        </form>
      </details>
    </>
  );
}
function WorkCard({
  record,
  path,
  documents,
  onSaved,
}: {
  record: MedicalRecord;
  path: string;
  documents: MedicalDocument[];
  onSaved: () => void;
}) {
  const value = record.data,
    action = useAction(onSaved);
  return (
    <form
      className="bean-medical-card"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void action.run(async () => {
          await data(
            path + '/' + record.id,
            patch({
              revision: record.revision,
              data: {
                title: value.title,
                date: value.date,
                interval: value.interval,
                instructions: value.instructions,
                status: f.get('status'),
                completedDocumentId: f.get('document') || null,
              },
            }),
          );
        }, 'Record updated.');
      }}
    >
      <h3>{String(value.title)}</h3>
      <p>{String(value.date ?? value.interval ?? 'Date not recorded')}</p>
      <p>{String(value.instructions)}</p>
      <span className="bean-medical-badge">{label(String(value.status))}</span>
      <details>
        <summary>Update this record</summary>
        <label>
          State
          <select aria-label="State" name="status" defaultValue={String(value.status)}>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <label>
          Link a lab report (optional)
          <select name="document" defaultValue={String(value.completedDocumentId ?? '')}>
            <option value="">No linked document</option>
            {documents
              .filter((doc) => doc.documentType === 'laboratory_report')
              .map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.originalFilename}
                </option>
              ))}
          </select>
        </label>
        <button disabled={action.busy}>Save tracking state</button>
      </details>
      {action.feedback}
    </form>
  );
}
function Timeline() {
  const [page, setPage] = useState(1),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [type, setType] = useState('');
  const list = useLoad<List<TimelineEntry>>(
    'medical-timeline?limit=25&page=' +
      page +
      (from ? '&from=' + from : '') +
      (to ? '&to=' + to : '') +
      (type ? '&type=' + type : ''),
  );
  return (
    <>
      <div className="bean-medical-heading">
        <span>
          <Clock size={20} />
        </span>
        <div>
          <h2>Health history</h2>
          <p>Your records through time.</p>
        </div>
      </div>
      <details className="bean-medical-card">
        <summary>Filter history</summary>
        <label>
          Event type
          <select
            aria-label="Event type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All events</option>
            {[
              'document',
              'laboratory',
              'prescription',
              'medications',
              'test_orders',
              'appointments',
              'treatment_events',
            ].map((value) => (
              <option key={value} value={value}>
                {label(value)}
              </option>
            ))}
          </select>
        </label>
        <div className="bean-medical-date-range">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
        <p>
          Date filters use medical event dates. Undated uploads remain undated and appear
          when no date filter is set.
        </p>
      </details>
      <Loading state={list} />
      {!list.loading && !list.result?.data.length && (
        <Empty>No events match these filters.</Empty>
      )}
      {list.result?.data.map((entry) => (
        <article key={entry.id} className="bean-medical-timeline-entry">
          <span className="bean-medical-badge">{label(entry.type)}</span>
          <h3>{entry.title}</h3>
          <p>
            {entry.eventDate
              ? 'Event: ' + entry.eventDate
              : 'Medical event date not recorded'}
          </p>
          <small>Recorded/uploaded: {entry.uploadedAt.slice(0, 10)}</small>
          <p>{entry.source}</p>
          {entry.documentId && <Original documentId={entry.documentId} />}
        </article>
      ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
    </>
  );
}
