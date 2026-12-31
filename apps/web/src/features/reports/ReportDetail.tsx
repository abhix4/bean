import { SearchSelect } from '../../ui/SearchPicker';
import { request as fetchPage } from '../../api';
import { useObjectUrl } from '../review/useObjectUrl';
import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Trash2, RefreshCw, Check, ExternalLink } from 'lucide-react';
import { DocumentPreview } from '../review/DocumentPreview';
import { ReviewProgress } from '../review/ReviewProgress';
import { authHeaders } from '../../auth/firebase';
import type {
  ReportDto,
  ExtractionDto,
} from '../../../../../packages/shared/src/reports';
import { request, needsPassword } from './client';
import { button, card, field, primary } from './styles';
import { ReviewItem } from './ReviewItem';

export function ReportDetail({
  id,
  back,
  onRecordsChanged,
  onLabRecord,
}: {
  id: string;
  back: () => void;
  onRecordsChanged: () => void;
  onLabRecord: (id: string, reportDate?: string | null) => void;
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
    [blob, setBlob] = useState<Blob | null>(null),
    [sourcePage, setSourcePage] = useState(1),
    [deleteMode, setDeleteMode] = useState<'keep' | 'delete'>('keep'),
    [confirmation, setConfirmation] = useState<{
      message: string;
      run: () => Promise<void>;
    } | null>(null);
  const original = useObjectUrl(blob);
  const pending = useRef<AbortController | null>(null);
  const confirmationDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!confirmation) return;
    const dialog = confirmationDialog.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [confirmation]);
  async function load() {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    const { signal } = controller;
    try {
      const value = await request<ReportDto>('reports/' + id, { signal });
      const rows: ExtractionDto[] = [];
      for (let page = 1; ; page++) {
        const body = await fetchPage<{
          data: ExtractionDto[];
          meta: { hasMore: boolean };
        }>(`reports/${id}/extractions?limit=100&page=${page}`, { signal });
        rows.push(...body.data);
        if (!body.meta.hasMore) break;
      }
      if (signal.aborted) return;
      setError('');
      setReport(value);
      if (value.deletionMode === 'keep' || value.deletionMode === 'delete')
        setDeleteMode(value.deletionMode);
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
      if (!signal.aborted) setError((e as Error).message);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }
  useEffect(() => {
    void load();
    return () => pending.current?.abort();
  }, [id]);
  useEffect(() => {
    if (report?.status !== 'processing') return;
    const timer = setInterval(() => {
      if (!pending.current) void load();
    }, 3000);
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
      setBlob(await r.blob());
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
              onClose={() => setBlob(null)}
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
                        onLabRecord(
                          item.confirmedLabResultId,
                          item.effective.measurementDate,
                        )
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
            <div className="block text-[length:var(--type-label)] text-[#8a9681]">
              When deleting this report
              <SearchSelect
                label="When deleting this report"
                value={deleteMode}
                onChange={(value) => setDeleteMode(value as 'keep' | 'delete')}
                disabled={busy || report.storageState === 'deleting'}
                options={[
                  { value: 'keep', label: 'Keep confirmed measurements in Records' },
                  {
                    value: 'delete',
                    label: 'Delete this report and its imported measurements',
                  },
                ]}
              />
            </div>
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
        <dialog
          ref={confirmationDialog}
          onCancel={() => setConfirmation(null)}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="report-confirm-title"
          className={
            card +
            ' m-auto w-[calc(100%-40px)] max-w-[390px] shadow-xl backdrop:bg-[#273222]/40'
          }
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
        </dialog>
      )}
    </section>
  );
}
