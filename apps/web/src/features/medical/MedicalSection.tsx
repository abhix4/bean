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
} from 'lucide-react';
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
}: {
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
        <Medications onChanged={onChanged} />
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
        {url ? 'Close original' : 'View original document'}
      </button>
      {action.feedback}
      {url && (
        <div className="bean-medical-preview">
          {mime === 'application/pdf' ? (
            <>
              <iframe
                title="Original medical document"
                src={url + '#view=FitH'}
                sandbox="allow-same-origin"
              />
              <p>
                PDF preview depends on your browser. Download the original if it cannot be
                displayed.
              </p>
            </>
          ) : (
            <img src={url} alt="Original medical document" />
          )}
          <a href={url} download={filename}>
            Download original
          </a>
        </div>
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
    [selected, setSelected] = useState<string | null>(null);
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
          <h2>My documents</h2>
          <p>Reports and prescriptions, together.</p>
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
                Used only to open an authorized document; never saved or sent to Gemini.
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
      <Loading state={list} />
      {!list.loading && !list.error && !list.result?.data.length && (
        <Empty>Add a report or prescription to get started.</Empty>
      )}
      {list.result?.data.map((doc) => (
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
              {!doc.typeConfirmed && doc.documentType !== 'unknown' ? ' · Suggested' : ''}
              <br />
              {doc.createdAt.slice(0, 10)}
              {doc.prescriptionId
                ? ' · ' + (doc.reportStatus === 'completed' ? 'Saved' : 'Ready to review')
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
        if (current.classification?.requiresClarification && !current.typeConfirmed)
          return;
      }
      if (current.documentType === 'prescription') {
        const result = await data<{ prescriptionId: string }>(
          'documents/' + id + '/extract',
          post(input),
        );
        onPrescription(result.prescriptionId);
      } else if (current.documentType === 'laboratory_report') {
        await data('documents/' + id + '/extract', post(input));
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
                  Allow Gemini to read this document.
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
    <>
      <button className="bean-medical-back" onClick={back}>
        <ArrowLeft size={15} />
        Back to records
      </button>
      <Loading state={load} />
      {rx && (
        <>
          <h2>Check your prescription</h2>
          <p>
            {rx.metadata.prescriptionDate ?? 'Undated'} ·{' '}
            {rx.metadata.doctorName ?? 'Doctor not recorded'}
          </p>
          <p className="bean-review-intro">
            Check each medicine against the original. Nothing is added until you confirm.
          </p>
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
          {rx.items.map((item) => (
            <div
              key={item.id}
              className="bean-medical-card"
              data-testid="prescription-item"
            >
              <MedicationReview
                key={item.id + ':' + item.revision}
                rx={rx}
                item={item}
                onSaved={load.reload}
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
                        onChange={(e) =>
                          setTests((current) =>
                            e.target.checked
                              ? [...current, index]
                              : current.filter((v) => v !== index),
                          )
                        }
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
            <div className="bean-medical-card">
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
                Only medicines marked “Looks right” and the tests you selected will be
                added. This records your review, not a clinical verification.
              </p>
              <button
                className="bean-medical-primary"
                disabled={action.busy || !ack || rx.original.unreadable || !rx.documentId}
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
    </>
  );
}
function MedicationReview({
  rx,
  item,
  onSaved,
}: {
  rx: PrescriptionDetail;
  item: PrescriptionItem;
  onSaved: () => void;
}) {
  const action = useAction(onSaved),
    [schedule, setSchedule] = useState(!!item.schedule);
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
      <details>
        <summary>Edit details</summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              decision = (e.nativeEvent as SubmitEvent)
                .submitter as HTMLButtonElement | null;
            void action.run(async () => {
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
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
                await data(
                  'prescriptions/' + rx.id + '/items/' + item.id,
                  patch({ revision: item.revision, reviewStatus: 'accepted' }),
                );
              }, 'Ready to add when you save.')
            }
          >
            Looks right
          </button>
          <button
            disabled={action.busy}
            onClick={() =>
              void action.run(async () => {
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
function Medications({ onChanged }: { onChanged: () => void }) {
  const [status, setStatus] = useState('active'),
    [page, setPage] = useState(1),
    [date, setDate] = useState(new Date().toLocaleDateString('en-CA')),
    [version, setVersion] = useState(0),
    [adding, setAdding] = useState(false);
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
    action = useAction(() => {
      setVersion((v) => v + 1);
      onChanged();
    }),
    key = useRef(crypto.randomUUID());
  return (
    <div className="bean-medicines-page">
      <h2 className="sr-only">Medications</h2>
      <section className="bean-dose-overview" aria-labelledby="dose-overview-title">
        <div className="bean-medicines-section-heading">
          <div>
            <span className="bean-medicines-eyebrow">YOUR SCHEDULE</span>
            <h3 id="dose-overview-title">Dose times</h3>
          </div>
          <Clock size={22} aria-hidden="true" />
        </div>
        <label className="bean-dose-date">
          Schedule date
          <input
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) setDate(e.target.value);
            }}
          />
        </label>
        <Loading state={schedule} />
        {!schedule.loading && !schedule.error && !schedule.result?.data.length && (
          <div className="bean-dose-empty">
            <p>No dose times for this date.</p>
            <small>Open a medicine’s More options to set prescribed times.</small>
          </div>
        )}
        {schedule.result?.data.map((row) => (
          <div className="bean-dose-schedule-row" key={row.id}>
            <strong>{String(row.medication.originalMedicationName)}</strong>
            <div className="bean-dose-time-chips">
              {(row.data.times as string[]).map((time) => (
                <span key={time}>{time}</span>
              ))}
            </div>
            <small>{String(row.data.timezone)}</small>
          </div>
        ))}
        <small className="bean-dose-caption">
          Scheduled times only. Log a dose below when you take it.
        </small>
      </section>
      <div className="bean-medicines-section-heading">
        <h2>Your medicines</h2>
        <button
          className="bean-medical-primary"
          aria-expanded={adding}
          aria-controls="bean-add-medicine"
          onClick={() => setAdding(!adding)}
        >
          {adding ? (
            'Cancel'
          ) : (
            <>
              <Plus size={16} />
              Add medicine
            </>
          )}
        </button>
      </div>
      {adding && (
        <div id="bean-add-medicine" className="bean-medical-card bean-add-medicine">
          <h3>Add a medicine</h3>
          <p>Enter the details from your prescription.</p>
          <form
            onChange={() => {
              key.current = crypto.randomUUID();
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget,
                f = new FormData(form);
              void action.run(async () => {
                await data('medications', {
                  ...post({ ...readMedication(f, blank), status: f.get('recordStatus') }),
                  headers: { 'Idempotency-Key': key.current },
                });
                form.reset();
                setAdding(false);
                key.current = crypto.randomUUID();
              }, 'Medication recorded. No doses have been marked taken.');
            }}
          >
            <fieldset disabled={action.busy}>
              <MedicationFieldsForm value={blank} />
              <label>
                Record status
                <select name="recordStatus" aria-label="Record status">
                  <option value="active">Active</option>
                  <option value="ended">Ended</option>
                  <option value="discontinued">Explicitly discontinued</option>
                </select>
              </label>
              <button className="bean-medical-primary">Add medication</button>
            </fieldset>
          </form>
        </div>
      )}
      {action.feedback}
      <div className="bean-medicines-tabs" aria-label="Medicine list">
        <button
          aria-pressed={status === 'active'}
          onClick={() => {
            setStatus('active');
            setPage(1);
          }}
        >
          Current
        </button>
        <button
          aria-pressed={status !== 'active'}
          onClick={() => {
            setStatus('');
            setPage(1);
          }}
        >
          History
        </button>
      </div>
      {status !== 'active' && (
        <label className="bean-medicines-history-filter">
          Medication view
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
          onSaved={() => {
            setVersion((v) => v + 1);
            onChanged();
          }}
        />
      ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
    </div>
  );
}
function MedicationCard({
  record,
  onSaved,
}: {
  record: MedicalRecord;
  onSaved: () => void;
}) {
  const action = useAction(onSaved),
    [logs, setLogs] = useState<MedicalRecord[] | null>(null),
    key = useRef(crypto.randomUUID());
  const med = record.data;
  return (
    <div className="bean-medical-card bean-medicine-card" data-testid="medication-card">
      <div className="bean-medicine-card-heading">
        <span className="bean-medicine-icon">
          <Pill size={20} />
        </span>
        <div>
          <h3>{String(med.originalMedicationName)}</h3>
          {Boolean(med.strength || med.strengthUnit) && (
            <span className="bean-medicine-strength">
              {[med.strength, med.strengthUnit].filter(Boolean).join(' ')}
            </span>
          )}
        </div>
        <span className="bean-medical-badge">{String(med.status)}</span>
      </div>
      {Boolean(med.dosageAmount || med.frequency) && (
        <p className="bean-medicine-dose-info">
          {[[med.dosageAmount, med.dosageUnit].filter(Boolean).join(' '), med.frequency]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      <p className="bean-medicine-instructions">
        {String(med.originalInstructions ?? 'Instructions not recorded.')}
      </p>
      {record.prescriptionId && <small>From your reviewed prescription</small>}
      <details className="bean-medication-dose">
        <summary>Log a dose</summary>
        <form
          onChange={() => {
            key.current = crypto.randomUUID();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action.run(async () => {
              await data('medication-logs', {
                ...post({
                  medicationId: record.id,
                  status: f.get('status'),
                  occurredAt: new Date(String(f.get('at'))).toISOString(),
                  scheduledFor: null,
                  notes: f.get('notes'),
                  sideEffects: f.get('effects'),
                }),
                headers: { 'Idempotency-Key': key.current },
              });
              key.current = crypto.randomUUID();
              setLogs(
                (
                  await request<List<MedicalRecord>>(
                    'medication-logs?medicationId=' + record.id,
                  )
                ).data,
              );
            }, 'Dose log saved.');
          }}
        >
          <label>
            Dose status
            <select aria-label="Dose status" name="status">
              <option value="taken">Taken</option>
              <option value="missed">Missed (explicitly reported)</option>
              <option value="skipped">Skipped</option>
            </select>
          </label>
          <label>
            Event date and time
            <input
              type="datetime-local"
              name="at"
              required
              defaultValue={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16)}
            />
          </label>
          <details>
            <summary>Notes or side effects (optional)</summary>
            <label>
              Notes
              <textarea name="notes" maxLength={2000} />
            </label>
            <label>
              Patient-reported side effects
              <textarea name="effects" maxLength={2000} />
            </label>
          </details>
          <button className="bean-medical-primary" disabled={action.busy}>
            Save dose log
          </button>
        </form>
      </details>
      <details className="bean-medication-options">
        <summary>More options</summary>
        <details>
          <summary>Set dose times</summary>
          <form
            onChange={() => {
              key.current = crypto.randomUUID();
            }}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action.run(async () => {
                await data('medications/' + record.id + '/schedules', {
                  ...post({
                    times: f.getAll('times').map(String).filter(Boolean),
                    daysOfWeek: f.getAll('days').map((value) => Number(value)),
                    startDate: med.startDate ?? null,
                    endDate: med.endDate ?? null,
                    verified: true,
                  }),
                  headers: { 'Idempotency-Key': key.current },
                });
                key.current = crypto.randomUUID();
              }, 'Verified schedule saved.');
            }}
          >
            <p>
              Only use explicit prescribed fixed times. Complex tapering or as-needed
              instructions cannot become schedules.
            </p>
            <ScheduleTimes />
            <ScheduleDays />
            <label className="bean-medical-check">
              <input type="checkbox" required />I verified the times against my prescribed
              instructions.
            </label>
            <button disabled={action.busy || med.status !== 'active'}>
              Save verified schedule
            </button>
          </form>
        </details>
        <details>
          <summary>Update medication status</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void action.run(async () => {
                await data(
                  'medications/' + record.id,
                  patch({
                    revision: record.revision,
                    status: f.get('status'),
                    reason: f.get('reason'),
                    confirm: true,
                  }),
                );
              }, 'Medication status updated with a history event.');
            }}
          >
            <p>
              A medication missing from a newer prescription is not automatically
              discontinued.
            </p>
            <label>
              Confirmed status
              <select
                aria-label="Confirmed status"
                name="status"
                defaultValue={String(med.status)}
              >
                <option value="active">Active</option>
                <option value="ended">Ended</option>
                <option value="discontinued">Explicitly discontinued</option>
              </select>
            </label>
            <label>
              Documented reason
              <textarea name="reason" required maxLength={2000} />
            </label>
            <label className="bean-medical-check">
              <input type="checkbox" required />I explicitly confirm this change based on
              my treatment information.
            </label>
            <button disabled={action.busy}>Confirm status change</button>
          </form>
        </details>
        <button
          disabled={action.busy}
          onClick={() =>
            void action.run(
              async () =>
                setLogs(
                  (
                    await request<List<MedicalRecord>>(
                      'medication-logs?medicationId=' + record.id,
                    )
                  ).data,
                ),
              '',
            )
          }
        >
          View dose history
        </button>
        {logs && (
          <div>
            {!logs.length && <p>No doses logged yet.</p>}
            {logs.map((log) => (
              <p key={log.id}>
                {String(log.data.status)} · {String(log.data.occurredAt)}
                {log.data.sideEffects
                  ? ' · Patient report: ' + String(log.data.sideEffects)
                  : ''}
              </p>
            ))}
          </div>
        )}
      </details>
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
