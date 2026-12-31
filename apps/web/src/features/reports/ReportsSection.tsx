import { PageLoader } from '../../ui/PageLoader';
import { SearchSelect } from '../../ui/SearchPicker';
import { useState, useEffect, useRef } from 'react';
import { Upload, Camera, FileText, X } from 'lucide-react';
import { useObjectUrl } from '../review/useObjectUrl';
import { request } from '../../api';
import { authHeaders } from '../../auth/firebase';
import type { ReportDto } from '../../../../../packages/shared/src/reports';
import { needsPassword, ReportRequestError } from './client';
import { ReportDetail } from './ReportDetail';
import { button, card, field, primary } from './styles';

export function ReportsSection({
  reportId,
  onReportChange,
  onRecordsChanged,
  onLabRecord,
}: {
  reportId: string | null;
  onReportChange: (id: string | null) => void;
  onRecordsChanged: () => void;
  onLabRecord: (id: string, reportDate?: string | null) => void;
}) {
  const [reports, setReports] = useState<ReportDto[]>([]),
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
    [synthetic, setSynthetic] = useState(false),
    [dataClass, setDataClass] = useState<'synthetic' | 'real'>('synthetic'),
    [progress, setProgress] = useState<number | null>(null),
    [notice, setNotice] = useState(''),
    [password, setPassword] = useState(''),
    [passwordRequired, setPasswordRequired] = useState(false);
  const picker = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null),
    upload = useRef<XMLHttpRequest | null>(null);
  const localUrl = useObjectUrl(file);
  const pending = useRef<AbortController | null>(null);
  async function load(next = 1) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    setLoading(true);
    try {
      const body = await request<{
        data: ReportDto[];
        meta: { hasMore: boolean };
        config: typeof caps;
      }>(`reports?page=${next}&limit=20`, { signal });
      if (signal.aborted) return;
      setReports((old) => (next === 1 ? body.data : [...old, ...body.data]));
      setCaps(body.config);
      setHasMore(body.meta.hasMore);
      setPage(next);
      setError('');
    } catch (e) {
      if (!signal.aborted) setError((e as Error).message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }
  useEffect(() => {
    if (!reportId) void load();
    return () => {
      pending.current?.abort();
      upload.current?.abort();
      upload.current = null;
    };
  }, [reportId]);
  function choose(next: File | undefined) {
    if (!next || progress !== null) return;
    setSynthetic(false);
    setDataClass('synthetic');
    setFile(null);
    setPassword('');
    setPasswordRequired(false);
    if (picker.current) picker.current.value = '';
    if (camera.current) camera.current.value = '';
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
    setFile(next);
  }
  async function sendFile() {
    if (
      !file ||
      progress !== null ||
      (dataClass === 'synthetic' ? !synthetic : !caps.realDataEnabled)
    )
      return;
    const xhr = new XMLHttpRequest();
    upload.current = xhr;
    setProgress(0);
    setError('');
    try {
      const headers = await authHeaders();
      if (upload.current !== xhr) return;
      const form = new FormData();
      form.set('file', file);
      form.set('dataClass', dataClass);
      if (passwordRequired) form.set('password', password);
      const result = await new Promise<{ data: ReportDto; duplicate: boolean }>(
        (resolve, reject) => {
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
      onReportChange(result.data.id);
      setNotice(
        result.duplicate
          ? 'This file was already uploaded. Its existing report was opened.'
          : 'Report uploaded privately. Review consent before extracting.',
      );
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
        back={() => onReportChange(null)}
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
        disabled={progress !== null}
        accept="application/pdf,image/jpeg,image/png"
        aria-label="Choose medical report"
        onChange={(e) => choose(e.target.files?.[0])}
      />
      <input
        ref={camera}
        className="sr-only"
        type="file"
        disabled={progress !== null}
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
              onClick={() => {
                setFile(null);
                setPassword('');
              }}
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
            <div className="mt-[12px] block text-[length:var(--type-label)]">
              Data type
              <SearchSelect
                label="Data type"
                value={dataClass}
                onChange={(value) => setDataClass(value as 'synthetic' | 'real')}
                options={[
                  { value: 'synthetic', label: 'Synthetic report' },
                  { value: 'real', label: 'Personal report (privacy review enabled)' },
                ]}
              />
            </div>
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
                aria-label="Report upload"
                className="mt-[10px] h-[7px] w-full accent-[#627f58]"
                value={progress}
                max={100}
              />
              <button
                className={button + ' mt-[10px]'}
                onClick={() => {
                  upload.current?.abort();
                  upload.current = null;
                }}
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
      {loading && <PageLoader inline label="Loading reports" />}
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
            onClick={() => onReportChange(report.id)}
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
