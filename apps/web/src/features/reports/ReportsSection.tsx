import { useState, useEffect, useRef } from 'react';
import {
  Upload,
  Camera,
  FileText,
  ArrowLeft,
  Trash2,
  RefreshCw,
  Check,
  ExternalLink,
  X,
} from 'lucide-react';
import { DocumentPreview } from '../review/DocumentPreview';
import { ReviewProgress } from '../review/ReviewProgress';
import { authHeaders } from '../../auth/firebase';
import {
  biomarkerSuggestions,
  labUnits,
  knownMarker,
} from '../../../../../packages/shared/src';
import type {
  ReportDto,
  ExtractionDto,
} from '../../../../../packages/shared/src/reports';
const button =
  'stitch-button inline-flex min-h-[40px] items-center justify-center gap-[7px] rounded-[9px] border border-[#dce5d5] px-[12px] py-[9px] text-[length:var(--type-label)] text-[#607756] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const primary = button + ' stitch-primary bg-[#627f58] text-white border-[#627f58]';
const field =
  'block w-full min-w-0 rounded-[8px] border border-[#dfe5d8] bg-white p-[10px] text-[length:var(--type-label)] text-[#485640] mt-[6px]';
const card =
  'stitch-report-card rounded-[14px] border border-[#e2e9dc] bg-white p-[16px]';
class ReportRequestError extends Error {
  constructor(
    public code: string | undefined,
    message: string,
  ) {
    super(message);
  }
}
const needsPassword = (e: unknown) =>
  e instanceof ReportRequestError &&
  ['PDF_PASSWORD_REQUIRED', 'PDF_PASSWORD_INCORRECT'].includes(e.code || '');
async function request<T>(path: string, init?: RequestInit) {
  const r = await fetch('/api/' + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeaders()),
      ...init?.headers,
    },
  });
  const body = (await r.json()) as {
    data: T;
    error?: { code?: string; message: string; referenceId?: string };
  };
  if (!r.ok)
    throw new ReportRequestError(
      body.error?.code,
      (body.error?.message || 'The report request failed. Please retry.') +
        (body.error?.referenceId ? ` Reference: ${body.error.referenceId}.` : ''),
    );
  return body.data;
}
export function ReportsSection({
  initialReportId,
  onRecordsChanged,
  onLabRecord,
}: {
  initialReportId?: string | null;
  onRecordsChanged: () => void;
  onLabRecord: (id: string) => void;
}) {
  const [reports, setReports] = useState<ReportDto[]>([]),
    [reportId, setReportId] = useState<string | null>(initialReportId ?? null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [page, setPage] = useState(1),
    [hasMore, setHasMore] = useState(false);
  const [caps, setCaps] = useState({
      maxBytes: 10 * 1024 * 1024,
      maxPages: 15,
      realDataEnabled: false,
    }),
    [file, setFile] = useState<File | null>(null),
    [localUrl, setLocalUrl] = useState(''),
    [synthetic, setSynthetic] = useState(false),
    [dataClass, setDataClass] = useState<'synthetic' | 'real'>('synthetic'),
    [progress, setProgress] = useState<number | null>(null),
    [notice, setNotice] = useState(''),
    [password, setPassword] = useState(''),
    [passwordRequired, setPasswordRequired] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    upload = useRef<XMLHttpRequest | null>(null);
  async function load(next = 1) {
    setLoading(true);
    try {
      const r = await fetch(`/api/reports?page=${next}&limit=20`, {
        headers: await authHeaders(),
      });
      const body = (await r.json()) as {
        data: ReportDto[];
        meta: { hasMore: boolean };
        config: typeof caps;
        error?: { code?: string; message: string; referenceId?: string };
      };
      if (!r.ok) throw Error(body.error?.message || 'Unable to load reports');
      setReports((old) => (next === 1 ? body.data : [...old, ...body.data]));
      setCaps(body.config);
      setHasMore(body.meta.hasMore);
      setPage(next);
      setError('');
    } catch (e) {
      if (needsPassword(e)) setPasswordRequired(true);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    return () => upload.current?.abort();
  }, []);
  useEffect(() => {
    if (!file) {
      setLocalUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  function choose(next: File | undefined) {
    if (!next) return;
    setError('');
    setNotice('');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(next.type)) {
      setError('Choose a PDF, JPEG or PNG.');
      return;
    }
    if (next.size > caps.maxBytes) {
      setError('The selected report is larger than the upload limit.');
      return;
    }
    setPassword('');
    setPasswordRequired(false);
    setFile(next);
  }
  async function sendFile() {
    if (!file || progress !== null) return;
    setProgress(0);
    setError('');
    try {
      const headers = await authHeaders();
      const form = new FormData();
      form.set('file', file);
      form.set('dataClass', dataClass);
      if (passwordRequired) form.set('password', password);
      const result = await new Promise<{ data: ReportDto; duplicate: boolean }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest();
          upload.current = xhr;
          xhr.open('POST', '/api/reports');
          for (const [key, value] of Object.entries(headers))
            xhr.setRequestHeader(key, value);
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
          };
          xhr.onerror = () =>
            reject(Error('Upload failed. Check your connection and retry.'));
          xhr.onabort = () =>
            reject(Error('Upload cancelled. Refresh Reports before retrying.'));
          xhr.onload = () => {
            try {
              const body = JSON.parse(xhr.responseText);
              if (xhr.status < 200 || xhr.status >= 300)
                reject(
                  new ReportRequestError(
                    body.error?.code,
                    body.error?.message || 'Upload failed',
                  ),
                );
              else resolve(body);
            } catch {
              reject(Error('The upload response could not be read. Refresh and retry.'));
            }
          };
          xhr.send(form);
        },
      );
      setFile(null);
      setReportId(result.data.id);
      setNotice(
        result.duplicate
          ? 'This file was already uploaded. Its existing report was opened.'
          : 'Report uploaded privately. Review consent before extracting.',
      );
      await load();
    } catch (e) {
      if (needsPassword(e)) setPasswordRequired(true);
      setError((e as Error).message);
    } finally {
      setPassword('');
      setProgress(null);
      upload.current = null;
    }
  }
  if (reportId)
    return (
      <ReportDetail
        key={reportId}
        id={reportId}
        back={() => {
          setReportId(null);
          void load();
        }}
        onRecordsChanged={onRecordsChanged}
        onLabRecord={onLabRecord}
      />
    );
  return (
    <section className="mt-[24px] min-w-0" aria-label="Medical reports">
      <div className="mb-[16px] flex items-center justify-between gap-[8px]">
        <h2 className="text-[length:var(--type-body)] font-semibold">Your reports</h2>
        <button className={button} onClick={() => picker.current?.click()}>
          <Upload size={15} />
          Choose report
        </button>
      </div>
      <p className="text-[length:var(--type-label)] leading-[1.8] text-[#8a9681]">
        Upload a lab report to review its results. PDF, JPEG or PNG · up to{' '}
        {Math.floor(caps.maxBytes / 1024 / 1024)} MB · {caps.maxPages} PDF pages.
        Documents stay private. Extraction requires a separate consent step.
      </p>
      <input
        ref={picker}
        className="sr-only"
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        aria-label="Choose medical report"
        onChange={(e) => choose(e.target.files?.[0])}
      />
      <input
        ref={camera}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        aria-label="Take report photo"
        onChange={(e) => choose(e.target.files?.[0])}
      />
      <button className={button + ' mt-[12px]'} onClick={() => camera.current?.click()}>
        <Camera size={15} />
        Take a photo
      </button>
      {file && (
        <div className={card + ' mt-[16px]'}>
          <div className="flex items-start justify-between gap-[8px]">
            <div className="min-w-0">
              <b className="block break-words text-[length:var(--type-label)]">
                {file.name}
              </b>
              <span className="text-[length:var(--type-label)] text-[#8a9681]">
                {(file.size / 1024).toFixed(0)} KB
              </span>
            </div>
            <button
              className={button}
              aria-label="Remove chosen file"
              disabled={progress !== null}
              onClick={() => setFile(null)}
            >
              <X size={15} />
            </button>
          </div>
          {file.type.startsWith('image/') && localUrl && (
            <img
              src={localUrl}
              alt="Selected report preview"
              className="mt-[12px] max-h-[240px] w-full rounded-[8px] object-contain"
            />
          )}
          {caps.realDataEnabled && (
            <label className="mt-[12px] block text-[length:var(--type-label)]">
              Data type
              <select
                className={field}
                value={dataClass}
                onChange={(e) => setDataClass(e.target.value as 'synthetic' | 'real')}
              >
                <option value="synthetic">Synthetic report</option>
                <option value="real">Personal report (privacy review enabled)</option>
              </select>
            </label>
          )}
          {dataClass === 'synthetic' && (
            <label className="my-[15px] flex items-start gap-[8px] text-[length:var(--type-label)] leading-[1.6]">
              <input
                className="mt-[3px] size-[15px] shrink-0 accent-[#627f58]"
                type="checkbox"
                checked={synthetic}
                onChange={(e) => setSynthetic(e.target.checked)}
              />
              This is a synthetic report. I am not uploading real patient information.
            </label>
          )}
          {passwordRequired && (
            <label className="mt-[12px] block text-[length:var(--type-label)]">
              PDF opening password
              <input
                type="password"
                autoComplete="off"
                maxLength={1024}
                className={field}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <span className="mt-[6px] block text-[length:var(--type-label)] text-[#8a9681]">
                Used only for this request; never saved. Extraction may ask again.
              </span>
            </label>
          )}
          <button
            className={primary + ' mt-[12px] w-full'}
            disabled={progress !== null || (dataClass === 'synthetic' && !synthetic)}
            onClick={() => void sendFile()}
          >
            <Upload size={15} />
            {progress === null ? 'Upload privately' : `Uploading ${progress}%`}
          </button>
          {progress !== null && (
            <>
              <progress
                className="mt-[10px] h-[7px] w-full accent-[#627f58]"
                value={progress}
                max={100}
              />
              <button
                className={button + ' mt-[10px]'}
                onClick={() => upload.current?.abort()}
              >
                Cancel upload
              </button>
            </>
          )}
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="my-[14px] rounded-[10px] bg-[#edf2e9] p-[12px] text-[length:var(--type-label)]"
        >
          {notice}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="my-[14px] rounded-[10px] bg-[#f9eae3] p-[12px] text-[length:var(--type-label)] text-[#a26e55]"
        >
          {error}
          <button className={button + ' mt-[8px]'} onClick={() => void load()}>
            Refresh reports
          </button>
        </div>
      )}
      {loading && (
        <p
          role="status"
          className="py-[24px] text-[length:var(--type-label)] text-[#8a9681]"
        >
          Loading reports…
        </p>
      )}
      {!loading && !reports.length && !error && (
        <div className="py-[38px] text-center text-[#8a9681]">
          <FileText className="mx-auto mb-[12px]" size={28} />
          <h3 className="text-[length:var(--type-label)]">
            A clearer place for your lab reports.
          </h3>
          <p className="mt-[8px] text-[length:var(--type-label)]">
            Upload a synthetic report, review each result,
            <br />
            then choose what to save.
          </p>
        </div>
      )}
      <div className="mt-[18px] space-y-[10px]">
        {reports.map((report) => (
          <button
            className={card + ' block w-full cursor-pointer text-left'}
            key={report.id}
            onClick={() => setReportId(report.id)}
          >
            <span className="flex items-center gap-[9px] text-[length:var(--type-label)] font-medium">
              <FileText className="shrink-0 text-[#8a9978]" size={18} />
              <span className="min-w-0 break-words">{report.originalFilename}</span>
            </span>
            <span className="mt-[10px] flex flex-wrap justify-between gap-[8px] text-[length:var(--type-label)] text-[#8a9681]">
              <span>
                {report.reportDate || new Date(report.createdAt).toLocaleDateString()}
              </span>
              <span>
                {report.storageState === 'deleting'
                  ? 'Deletion needs retry'
                  : report.status.replace('_', ' ')}
              </span>
            </span>
          </button>
        ))}
      </div>
      {hasMore && (
        <button
          className={button + ' mt-[15px] w-full'}
          disabled={loading}
          onClick={() => void load(page + 1)}
        >
          Load more reports
        </button>
      )}
    </section>
  );
}
function ReportDetail({
  id,
  back,
  onRecordsChanged,
  onLabRecord,
}: {
  id: string;
  back: () => void;
  onRecordsChanged: () => void;
  onLabRecord: (id: string) => void;
}) {
  const [report, setReport] = useState<ReportDto | null>(null),
    [items, setItems] = useState<ExtractionDto[]>([]),
    [selection, setSelection] = useState<Record<string, boolean>>({}),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [consent, setConsent] = useState(false),
    [password, setPassword] = useState(''),
    [passwordRequired, setPasswordRequired] = useState(false),
    [ack, setAck] = useState(false),
    [filter, setFilter] = useState<'all' | 'pending' | 'approved'>('all'),
    [editing, setEditing] = useState<string[]>([]),
    [original, setOriginal] = useState(''),
    [sourcePage, setSourcePage] = useState(1),
    [deleteMode, setDeleteMode] = useState<'keep' | 'delete'>('keep'),
    [confirmation, setConfirmation] = useState<{
      message: string;
      run: () => Promise<void>;
    } | null>(null);
  useEffect(
    () => () => {
      if (original) URL.revokeObjectURL(original);
    },
    [original],
  );
  async function load() {
    try {
      const value = await request<ReportDto>('reports/' + id);
      setReport(value);
      if (value.deletionMode === 'keep' || value.deletionMode === 'delete')
        setDeleteMode(value.deletionMode);
      const rows: ExtractionDto[] = [];
      for (let page = 1; ; page++) {
        const r = await fetch(`/api/reports/${id}/extractions?limit=100&page=${page}`, {
          headers: await authHeaders(),
        });
        const body = (await r.json()) as {
          data: ExtractionDto[];
          meta: { hasMore: boolean };
          error?: { code?: string; message: string; referenceId?: string };
        };
        if (!r.ok)
          throw Error(body.error?.message || 'Unable to load extracted measurements');
        rows.push(...body.data);
        if (!body.meta.hasMore) break;
      }
      setItems(rows);
      setSelection((old) =>
        Object.fromEntries(
          rows.map((row) => [
            row.id,
            old[row.id] ??
              (['accepted', 'corrected'].includes(row.reviewStatus) &&
                !row.confirmedLabResultId),
          ]),
        ),
      );
    } catch (e) {
      if (needsPassword(e)) setPasswordRequired(true);
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, [id]);
  useEffect(() => {
    if (report?.status !== 'processing') return;
    const timer = setInterval(() => void load(), 3000);
    return () => clearInterval(timer);
  }, [report?.status, id]);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      if (needsPassword(e)) {
        setPasswordRequired(true);
        await load();
      }
      setError((e as Error).message);
    } finally {
      setPassword('');
      setBusy(false);
    }
  }
  async function viewOriginal(page = 1) {
    setSourcePage(Math.min(report?.pageCount || 1, Math.max(1, page)));
    if (original) return;
    await action(async () => {
      const r = await fetch(`/api/reports/${id}/file`, {
        headers: await authHeaders(),
        cache: 'no-store',
      });
      if (!r.ok)
        throw Error(
          'The original document could not be opened. Retry upload/deletion recovery if needed.',
        );
      setOriginal(URL.createObjectURL(await r.blob()));
    });
  }
  const selected = items.filter(
    (row) =>
      selection[row.id] &&
      !row.confirmedLabResultId &&
      ['accepted', 'corrected'].includes(row.reviewStatus),
  );
  if (loading && !report)
    return (
      <p
        role="status"
        className="py-[28px] text-[length:var(--type-label)] text-[#8a9681]"
      >
        Loading report…
      </p>
    );
  return (
    <section className="mt-[20px] min-w-0 stitch-review-sheet" aria-label="Report review">
      <datalist id="report-biomarker-suggestions">
        {biomarkerSuggestions.map(({ name, category }) => (
          <option key={name} value={name} label={category} />
        ))}
      </datalist>
      <button className={button + ' mb-[18px]'} disabled={busy} onClick={back}>
        <ArrowLeft size={14} />
        All reports
      </button>
      {error && (
        <div
          className="mb-[16px] rounded-[10px] bg-[#f9eae3] p-[12px] text-[length:var(--type-label)] leading-[1.7] text-[#a26e55]"
          role="alert"
        >
          {error}
          <button className={button + ' mt-[8px]'} onClick={() => void load()}>
            Refresh report
          </button>
        </div>
      )}
      {report && (
        <>
          <div className="stitch-review-heading">
            <h2>Lab review</h2>
            <span className="stitch-draft-badge">
              {report.status === 'completed' ? 'Saved' : 'Draft'}
            </span>
          </div>
          <h3 className="stitch-review-filename break-words font-[family-name:var(--font-ui)] text-[length:var(--type-subtitle)]">
            {report.originalFilename}
          </h3>
          <p className="my-[9px] text-[length:var(--type-label)] text-[#8a9681]">
            {report.laboratoryName || 'Laboratory not yet identified'} ·{' '}
            {report.reportDate || 'Report date not yet identified'}
          </p>
          <div className="mb-[18px] flex flex-wrap gap-[8px] text-[length:var(--type-label)] text-[#849477]">
            <span className="rounded-[6px] bg-[#edf2e9] px-[8px] py-[5px]">
              {report.status.replace('_', ' ')}
            </span>
            <span>
              {report.pageCount} {report.pageCount === 1 ? 'page' : 'pages'}
            </span>
            {report.errorCode && (
              <span>{report.errorCode.replaceAll('_', ' ').toLowerCase()}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-[8px]">
            <button
              className={button}
              disabled={busy || report.storageState !== 'stored'}
              onClick={() => void viewOriginal()}
            >
              <ExternalLink size={14} />
              View original
            </button>
            {original && (
              <a className={button} href={original} download={report.originalFilename}>
                Download original
              </a>
            )}
          </div>
          {original && (
            <DocumentPreview
              url={original}
              mime={report.mimeType}
              filename={report.originalFilename}
              title="Original medical report"
              page={sourcePage}
              onClose={() => setOriginal('')}
            />
          )}
          {report.documentWarnings.map((w, index) => (
            <p
              key={index}
              className="mt-[8px] rounded-[8px] bg-[#fbf3e7] p-[10px] text-[length:var(--type-label)] text-[#947b58]"
            >
              {w}
            </p>
          ))}
          {report.status === 'processing' && (
            <p
              className="my-[20px] text-[length:var(--type-label)] text-[#8a9681]"
              role="status"
            >
              Extracting printed measurements… Larger documents can take a few minutes.
              Refreshing does not create another extraction.
            </p>
          )}
          {report.storageState === 'stored' &&
            !items.some((row) => row.confirmedLabResultId) &&
            report.status !== 'processing' && (
              <details
                open={items.length ? undefined : true}
                className={card + ' mt-[20px]'}
              >
                <summary>
                  {items.length ? 'Read the report again' : 'Read this report'}
                </summary>
                <div>
                  <h3 className="text-[length:var(--type-label)] font-medium">
                    Extract, then review
                  </h3>
                  <p className="mt-[8px] text-[length:var(--type-label)] leading-[1.8] text-[#8a9681]">
                    {report.processingProvider || 'The selected AI provider'} will process
                    the entire selected document. Results can be wrong. Nothing enters
                    your laboratory history until you review and confirm it.
                  </p>
                  <label className="my-[14px] flex items-start gap-[8px] text-[length:var(--type-label)] leading-[1.7]">
                    <input
                      type="checkbox"
                      className="mt-[4px] size-[15px] shrink-0 accent-[#627f58]"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                    />
                    I consent to sending this document to{' '}
                    {report.processingProvider || 'the selected AI provider'} for
                    extraction.
                  </label>
                  {passwordRequired && (
                    <label className="mb-[14px] block text-[length:var(--type-label)]">
                      PDF opening password
                      <input
                        type="password"
                        disabled={busy}
                        autoComplete="off"
                        maxLength={1024}
                        className={field}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <span className="mt-[6px] block text-[length:var(--type-label)] text-[#8a9681]">
                        Used only for this extraction; never saved or sent to the AI
                        provider.
                      </span>
                    </label>
                  )}
                  <button
                    className={primary + ' w-full'}
                    disabled={busy || !consent || (passwordRequired && !password)}
                    onClick={() =>
                      void action(async () => {
                        const started = await request<ReportDto>(
                          'reports/' + id + '/extract',
                          {
                            method: 'POST',
                            body: JSON.stringify({
                              consent: true,
                              ...(passwordRequired ? { password } : {}),
                            }),
                          },
                        );
                        await load();
                        setNotice(
                          started.status === 'processing'
                            ? 'Extraction is queued. Keep this page open or refresh to check progress.'
                            : 'Extraction is ready. Compare every measurement with the original.',
                        );
                      })
                    }
                  >
                    <RefreshCw size={14} />
                    {busy
                      ? 'Processing…'
                      : report.status === 'uploaded'
                        ? 'Extract measurements'
                        : 'Retry extraction'}
                  </button>
                </div>
              </details>
            )}
          {notice && (
            <p
              role="status"
              className="my-[14px] rounded-[9px] bg-[#edf2e9] p-[12px] text-[length:var(--type-label)]"
            >
              {notice}
            </p>
          )}
          {items.length > 0 && (
            <>
              <ReviewProgress
                total={items.length}
                reviewed={
                  items.filter(
                    (row) => row.reviewStatus !== 'pending' || !!row.confirmedLabResultId,
                  ).length
                }
                approved={selected.length}
                saved={
                  items.every(
                    (row) =>
                      !!row.confirmedLabResultId || row.reviewStatus === 'rejected',
                  ) && report.status === 'completed'
                }
              />
              <div className="bean-review-filters" aria-label="Filter measurements">
                {(['all', 'pending', 'approved'] as const).map((value) => (
                  <button
                    key={value}
                    aria-pressed={filter === value}
                    disabled={busy || editing.length > 0}
                    onClick={() => setFilter(value)}
                  >
                    {value === 'all'
                      ? 'All results'
                      : value === 'pending'
                        ? 'Needs review'
                        : 'Approved'}
                    <span>
                      {
                        items.filter(
                          (row) =>
                            value === 'all' ||
                            (value === 'pending'
                              ? row.reviewStatus === 'pending' &&
                                !row.confirmedLabResultId
                              : ['accepted', 'corrected'].includes(row.reviewStatus) ||
                                !!row.confirmedLabResultId),
                        ).length
                      }
                    </span>
                  </button>
                ))}
              </div>
              <p className="mb-[14px] text-[length:var(--type-label)] leading-[1.8] text-[#8a9681]">
                Compare each result with the original. Edit anything incorrect, then
                approve it. Leave out results you do not want to save.
              </p>
              <div className="space-y-[14px]">
                {items
                  .filter(
                    (row) =>
                      filter === 'all' ||
                      (filter === 'pending'
                        ? row.reviewStatus === 'pending' && !row.confirmedLabResultId
                        : ['accepted', 'corrected'].includes(row.reviewStatus) ||
                          !!row.confirmedLabResultId),
                  )
                  .map((item) => (
                    <ReviewItem
                      key={item.id + ':' + item.revision}
                      item={item}
                      busy={busy}
                      selected={!!selection[item.id]}
                      select={(value) => {
                        setSelection((old) => ({ ...old, [item.id]: value }));
                        setAck(false);
                      }}
                      onEditing={(dirty) => {
                        setEditing((old) =>
                          dirty
                            ? old.includes(item.id)
                              ? old
                              : [...old, item.id]
                            : old.includes(item.id)
                              ? old.filter((key) => key !== item.id)
                              : old,
                        );
                        if (dirty) setAck(false);
                      }}
                      source={() => void viewOriginal(item.effective.sourcePage || 1)}
                      viewLab={() =>
                        item.confirmedLabResultId &&
                        onLabRecord(item.confirmedLabResultId)
                      }
                      save={async (body) => {
                        await action(async () => {
                          await request(`reports/${id}/extractions/${item.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify(body),
                          });
                          setSelection((old) => ({
                            ...old,
                            [item.id]: ['accepted', 'corrected'].includes(
                              (body as { reviewStatus: string }).reviewStatus,
                            ),
                          }));
                          setEditing((old) => old.filter((key) => key !== item.id));
                          setAck(false);
                          await load();
                        });
                      }}
                    />
                  ))}
              </div>
              {!items.every((row) => !!row.confirmedLabResultId) && (
                <div className="bean-review-save" id="document-review-save">
                  <div className="bean-review-save-heading">
                    <strong>
                      {selected.length} {selected.length === 1 ? 'result' : 'results'}{' '}
                      ready to save
                    </strong>
                    <span>Nothing is added until you save.</span>
                  </div>
                  {!!editing.length && (
                    <p role="status">Save or approve your edits before continuing.</p>
                  )}
                  <label className="flex items-start gap-[8px] text-[length:var(--type-label)] leading-[1.8]">
                    <input
                      className="mt-[5px] size-[15px] shrink-0 accent-[#627f58]"
                      type="checkbox"
                      checked={ack}
                      onChange={(e) => setAck(e.target.checked)}
                    />
                    I compared selected measurements with the original and reviewed any
                    source, duplicate or date warnings.
                  </label>
                  <button
                    className={primary + ' mt-[15px] w-full'}
                    disabled={
                      busy ||
                      editing.length > 0 ||
                      !ack ||
                      (!selected.length &&
                        !items.every((row) => row.reviewStatus === 'rejected'))
                    }
                    onClick={() =>
                      void action(async () => {
                        const result = await request<{ saved: unknown[] }>(
                          'reports/' + id + '/confirm',
                          {
                            method: 'POST',
                            body: JSON.stringify({
                              extractionIds: selected.map((row) => row.id),
                              confirm: true,
                              acknowledgeWarnings: ack,
                            }),
                          },
                        );
                        await load();
                        onRecordsChanged();
                        setAck(false);
                        setNotice(
                          `${result.saved.length} results saved to your laboratory records.`,
                        );
                      })
                    }
                  >
                    <Check size={15} />
                    {busy
                      ? 'Saving…'
                      : selected.length
                        ? `Save ${selected.length} ${selected.length === 1 ? 'result' : 'results'}`
                        : 'Finish review'}
                  </button>
                </div>
              )}
            </>
          )}
          {report.storageState !== 'stored' && report.storageState !== 'deleting' && (
            <p className="my-[16px] text-[length:var(--type-label)] text-[#a26e55]">
              This upload is incomplete. Re-upload the same file to recover it, or delete
              this recovery record.
            </p>
          )}
          <details className="mt-[28px] border-t border-[#e3e9da] pt-[18px] bean-review-manage">
            <summary>Manage report</summary>
            <label className="block text-[length:var(--type-label)] text-[#8a9681]">
              When deleting this report
              <select
                className={field}
                value={deleteMode}
                onChange={(e) => setDeleteMode(e.target.value as 'keep' | 'delete')}
                disabled={busy || report.storageState === 'deleting'}
              >
                <option value="keep">Keep confirmed measurements in Records</option>
                <option value="delete">
                  Delete this report and its imported measurements
                </option>
              </select>
            </label>
            <button
              className={button + ' mt-[12px] text-[#aa786b]'}
              disabled={busy || report.status === 'processing'}
              onClick={() =>
                setConfirmation({
                  message:
                    deleteMode === 'keep'
                      ? 'Delete the original report and extraction drafts? Confirmed measurements will remain.'
                      : 'Delete this report and all measurements imported from it?',
                  run: async () => {
                    await request('reports/' + id + '?measurements=' + deleteMode, {
                      method: 'DELETE',
                    });
                    onRecordsChanged();
                    back();
                  },
                })
              }
            >
              <Trash2 size={14} />
              {report.storageState === 'deleting' ? 'Retry deletion' : 'Delete report'}
            </button>
          </details>
        </>
      )}
      {confirmation && (
        <div className="fixed inset-y-0 left-1/2 z-50 flex w-full max-w-[430px] -translate-x-1/2 items-center bg-[#273222]/40 p-[20px]">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="report-confirm-title"
            className={card + ' w-full shadow-xl'}
          >
            <h3
              id="report-confirm-title"
              className="text-[length:var(--type-body)] font-medium"
            >
              Confirm your choice
            </h3>
            <p className="my-[18px] text-[length:var(--type-label)] leading-[1.8]">
              {confirmation.message}
            </p>
            <div className="flex justify-end gap-[10px]">
              <button autoFocus className={button} onClick={() => setConfirmation(null)}>
                Cancel
              </button>
              <button
                className={primary}
                onClick={() => {
                  const run = confirmation.run;
                  setConfirmation(null);
                  void action(run);
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
function ReviewItem({
  item,
  busy,
  selected,
  select,
  source,
  onEditing,
  viewLab,
  save,
}: {
  item: ExtractionDto;
  busy: boolean;
  selected: boolean;
  select: (value: boolean) => void;
  source: () => void;
  onEditing: (dirty: boolean) => void;
  viewLab: () => void;
  save: (body: unknown) => Promise<void>;
}) {
  const value = item.effective;
  const suggestions = item.original.advisorySuggestions;
  const suggestedUnit = suggestions?.unit;
  const suggestedSpecimen = suggestions?.specimenType;
  const [marker, setMarker] = useState(value.biomarker || ''),
    [raw, setRaw] = useState(value.rawValue || ''),
    [unit, setUnit] = useState(value.originalUnit || ''),
    [date, setDate] = useState(value.measurementDate || ''),
    [specimen, setSpecimen] = useState(value.specimenType?.toLowerCase() || ''),
    [editSpecimen, setEditSpecimen] = useState(false);
  const supported = knownMarker(marker),
    units = supported ? labUnits[supported] : [],
    hasAvailableSuggestion =
      (!value.originalUnit && suggestions?.unit) ||
      (!value.specimenType && suggestions?.specimenType);
  const locked = !!item.confirmedLabResultId;
  const dirty =
    marker !== (value.biomarker || '') ||
    raw !== (value.rawValue || '') ||
    unit !== (value.originalUnit || '') ||
    date !== (value.measurementDate || '') ||
    specimen !== (value.specimenType?.toLowerCase() || '');
  useEffect(() => {
    onEditing(dirty);
  }, [dirty, onEditing]);
  function edit(update: () => void) {
    update();
    select(false);
  }
  return (
    <article
      className={card + ' bean-review-item'}
      data-testid="extraction-item"
      data-review-state={locked ? 'saved' : item.reviewStatus}
    >
      <div className="flex items-start justify-between gap-[10px]">
        <div>
          <h4 className="text-[length:var(--type-label)] font-medium">
            {value.biomarker ||
              item.original.originalMarkerName ||
              'Unrecognized measurement'}
          </h4>
          <span className="mt-[5px] block text-[length:var(--type-label)] text-[#8a9681]">
            {locked
              ? 'Saved to Records'
              : item.reviewStatus === 'pending'
                ? 'Needs review'
                : item.reviewStatus === 'rejected'
                  ? 'Left out'
                  : 'Approved'}
          </span>
        </div>
        {!locked && (
          <label className="flex items-center gap-[5px] text-[length:var(--type-label)]">
            <input
              className="size-[15px] accent-[#627f58]"
              type="checkbox"
              checked={selected}
              disabled={
                busy || dirty || !['accepted', 'corrected'].includes(item.reviewStatus)
              }
              onChange={(e) => select(e.target.checked)}
            />
            Include
          </label>
        )}
      </div>
      <p className="bean-lab-result-value">
        {value.rawValue ?? 'Unreadable'}{' '}
        <span>{value.originalUnit || 'No unit reported'}</span>
      </p>
      <p className="bean-lab-result-date">
        {value.measurementDate || 'Date needs checking'}
        {value.specimenType ? ' · ' + value.specimenType : ''}
      </p>
      <details className="bean-lab-source">
        <summary>Source details</summary>
        <div className="my-[12px] rounded-[8px] bg-[#f5f6ef] p-[10px] text-[length:var(--type-label)] leading-[1.8]">
          <b>Original extraction</b>
          <p>
            {item.original.originalMarkerName ||
              item.original.biomarker ||
              'Unreadable label'}{' '}
            · {item.original.rawValue ?? 'Value unreadable'}{' '}
            {item.original.originalUnit || '(no unit reported)'}
          </p>
          {item.original.testContext && (
            <p>
              Test: {item.original.testContext.name} · Specimen:{' '}
              {item.original.testContext.specimenType || 'Not stated'}
              {item.original.testContext.sourcePage
                ? ` · page ${item.original.testContext.sourcePage}`
                : ''}
            </p>
          )}
          {item.original.testContext?.sourceExcerpt && (
            <blockquote className="text-[#8a9681]">
              {item.original.testContext.sourceExcerpt}
            </blockquote>
          )}
          <p>Reference: {item.original.referenceRange || 'Not printed / unreadable'}</p>
          <p>
            Date: {item.original.measurementDate || 'Missing'} · Specimen:{' '}
            {item.original.specimenType || 'Missing'}
          </p>
          {item.original.sourceExcerpt && (
            <blockquote className="mt-[6px] break-words text-[#8a9681]">
              “{item.original.sourceExcerpt}”
            </blockquote>
          )}
          <button className={button + ' mt-[8px]'} onClick={source}>
            View source page {item.original.sourcePage ?? 'unknown'}
          </button>
        </div>
      </details>
      {item.warnings
        .filter((warning) => warning.blocking)
        .map((warning) => (
          <p key={warning.code} className="bean-review-blocker" role="alert">
            {warning.message}
          </p>
        ))}
      {!!item.warnings.filter((warning) => !warning.blocking).length && (
        <details className="bean-review-warning">
          <summary>
            {item.warnings.filter((warning) => !warning.blocking).length}{' '}
            {item.warnings.filter((warning) => !warning.blocking).length === 1
              ? 'detail'
              : 'details'}{' '}
            to check
          </summary>
          {item.warnings
            .filter((warning) => !warning.blocking)
            .map((warning) => (
              <p key={warning.code}>{warning.message}</p>
            ))}
        </details>
      )}
      {!locked && (
        <fieldset disabled={busy} className="mt-[12px] space-y-[12px] border-0 p-0">
          <details
            className="bean-lab-edit"
            open={item.warnings.some((w) => w.blocking) ? true : undefined}
          >
            <summary>Edit result</summary>
            <label className="block text-[length:var(--type-label)]">
              Biomarker
              <input
                className={field}
                value={marker}
                maxLength={120}
                list="report-biomarker-suggestions"
                onChange={(e) => edit(() => setMarker(e.target.value))}
                placeholder="Enter biomarker name"
              />
            </label>
            <div className="grid min-w-0 grid-cols-2 gap-[10px]">
              <label className="block min-w-0 text-[length:var(--type-label)]">
                Exact numeric value
                <input
                  className={field}
                  inputMode="decimal"
                  value={raw}
                  onChange={(e) => edit(() => setRaw(e.target.value))}
                />
              </label>
              <div className="block min-w-0 text-[length:var(--type-label)]">
                <label className="block">
                  Original unit
                  <input
                    className={field}
                    value={unit}
                    maxLength={40}
                    list={'report-units-' + item.id}
                    onChange={(e) => edit(() => setUnit(e.target.value))}
                    placeholder="No unit reported (leave blank)"
                  />
                  <datalist id={'report-units-' + item.id}>
                    {units.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </label>
                {!unit && suggestedUnit && (
                  <button
                    type="button"
                    className={button + ' mt-[6px]'}
                    onClick={() => edit(() => setUnit(suggestedUnit))}
                  >
                    Use AI suggestion: {suggestedUnit}
                  </button>
                )}
              </div>
            </div>
            <label className="block text-[length:var(--type-label)]">
              Measurement / specimen collection date
              <input
                className={field}
                type="date"
                value={/^\d{4}-\d{2}-\d{2}/.test(date) ? date.slice(0, 10) : ''}
                onChange={(e) => edit(() => setDate(e.target.value))}
              />
            </label>
            {item.original.testContext && specimen && !editSpecimen ? (
              <div className="text-[length:var(--type-label)] text-[#8a9681]">
                Specimen: {specimen} ·{' '}
                {specimen === item.original.testContext.specimenType?.toLowerCase() &&
                !item.original.rowSpecimenType
                  ? `from ${item.original.testContext.name}`
                  : 'result-specific specimen'}
                <button
                  className={button + ' ml-[8px]'}
                  onClick={() => setEditSpecimen(true)}
                >
                  Edit specimen
                </button>
              </div>
            ) : (
              <>
                {' '}
                <div>
                  <label className="block text-[length:var(--type-label)]">
                    Specimen
                    <select
                      className={field}
                      value={
                        ['serum', 'plasma', 'blood', 'whole blood', 'urine'].includes(
                          specimen,
                        )
                          ? specimen
                          : ''
                      }
                      onChange={(e) => edit(() => setSpecimen(e.target.value))}
                    >
                      <option value="">Confirm specimen</option>
                      {['serum', 'plasma', 'blood', 'whole blood', 'urine'].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  {!specimen && suggestedSpecimen && (
                    <button
                      type="button"
                      className={button + ' mt-[6px]'}
                      onClick={() => edit(() => setSpecimen(suggestedSpecimen))}
                    >
                      Use AI suggestion: {suggestedSpecimen}
                    </button>
                  )}
                </div>
              </>
            )}
            {hasAvailableSuggestion && (
              <p className="text-[length:var(--type-label)] text-[#947b58]">
                AI suggestions are general guidance, not values reported by the lab. Check
                the original before applying them.
              </p>
            )}
            {dirty && (
              <p className="text-[length:var(--type-label)] text-[#947b58]">
                Approve your changes below when they match the original.
              </p>
            )}
          </details>
          <div className="flex flex-wrap gap-[7px]">
            {dirty && (
              <button
                className={button}
                onClick={() =>
                  void save({
                    revision: item.revision,
                    reviewStatus: 'pending',
                    corrections: {
                      biomarker: marker || null,
                      rawValue: raw || null,
                      numericValue:
                        raw.trim() && Number.isFinite(Number(raw)) ? Number(raw) : null,
                      originalUnit: unit.trim() || null,
                      measurementDate: date || null,
                      specimenType: specimen || null,
                    },
                  })
                }
              >
                Save corrections
              </button>
            )}
            <button
              className={primary}
              disabled={
                !dirty &&
                (item.warnings.some((w) => w.blocking) ||
                  ['accepted', 'corrected'].includes(item.reviewStatus))
              }
              onClick={() =>
                void save({
                  revision: item.revision,
                  reviewStatus: 'accepted',
                  ...(dirty
                    ? {
                        corrections: {
                          biomarker: marker || null,
                          rawValue: raw || null,
                          numericValue:
                            raw.trim() && Number.isFinite(Number(raw))
                              ? Number(raw)
                              : null,
                          originalUnit: unit.trim() || null,
                          measurementDate: date || null,
                          specimenType: specimen || null,
                        },
                      }
                    : {}),
                })
              }
            >
              <Check size={13} />
              {dirty
                ? 'Save & approve'
                : ['accepted', 'corrected'].includes(item.reviewStatus)
                  ? 'Approved'
                  : 'Approve result'}
            </button>
            <button
              className={button + ' text-[#aa786b]'}
              onClick={() =>
                void save({ revision: item.revision, reviewStatus: 'rejected' })
              }
            >
              Leave out
            </button>
          </div>
        </fieldset>
      )}
      {locked && (
        <div className="mt-[12px] rounded-[8px] bg-[#edf2e9] p-[10px] text-[length:var(--type-label)] leading-[1.8]">
          <b>
            {item.corrected ? 'Confirmed with your corrections' : 'Confirmed measurement'}
          </b>
          <p>
            {value.rawValue} {value.originalUnit || '(no unit)'} · {value.measurementDate}
          </p>
          <p className="text-[length:var(--type-label)] text-[#8a9681]">
            The saved laboratory record shows any later edits.
          </p>
        </div>
      )}
      {locked && (
        <button className={button + ' mt-[10px]'} onClick={viewLab}>
          <ExternalLink size={14} />
          View saved laboratory record
        </button>
      )}
    </article>
  );
}
