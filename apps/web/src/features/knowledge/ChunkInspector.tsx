import { SearchSelect } from '../../ui/SearchPicker';
import { PdfPage } from './PdfPage';
import { DocumentPreview } from '../review/DocumentPreview';
import { useEffect, useState } from 'react';
import { request } from '../medical/client';
import { authHeaders } from '../../auth/firebase';
import { contextSignals } from '../../../../../packages/knowledge/src/evaluation';
import { base, Debug, type Row } from './StudioPanels';
type Chunk = {
  id: string;
  kind: string;
  content: string;
  pageStart: number;
  pageEnd: number;
  tokenCount: number;
  parentChunkId: string | null;
  blockIds: string[];
  sourceSpans?: {
    start: number;
    end: number;
    sourceBlock: string;
    pageStart: number;
    pageEnd: number;
  }[];
  warnings?: string[];
};
function normalize(r: Row): Chunk {
  return {
    ...r,
    id: String(r.id),
    kind: String(r.kind),
    content: String(r.content),
    pageStart: Number(r.pageStart ?? r.page_start),
    pageEnd: Number(r.pageEnd ?? r.page_end),
    tokenCount: Number(r.tokenCount ?? r.token_count),
    parentChunkId: (r.parentChunkId ?? r.parent_chunk_id ?? null) as string | null,
    blockIds:
      typeof r.block_ids === 'string' ? JSON.parse(r.block_ids) : r.blockIds || [],
  } as Chunk;
}
export function ChunkInspector({ versionId }: { versionId: string }) {
  const [fullPreview, setFullPreview] = useState(false);
  const [chunks, setChunks] = useState<Chunk[]>([]),
    [offset, setOffset] = useState(0),
    [index, setIndex] = useState(0),
    [pdf, setPdf] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [filter, setFilter] = useState(''),
    [kind, setKind] = useState('all'),
    [focus, setFocus] = useState('');
  const path = base + 'documents/' + versionId;
  useEffect(() => {
    setChunks([]);
    setFullPreview(false);
    setOffset(0);
    setFocus('');
    setIndex(0);
  }, [versionId]);
  useEffect(() => {
    if (!versionId) return;
    let disposed = false;
    setBusy(true);
    setError('');
    void request<{ data: Row[]; offset?: number }>(
      path + '/chunks?limit=30&offset=' + offset + (focus ? '&focus=' + focus : ''),
    )
      .then((v) => {
        if (!disposed) {
          const data = v.data.map(normalize);
          setChunks(data);
          if (v.offset !== undefined) setOffset(v.offset);
          setIndex(
            Math.max(
              0,
              data.findIndex((c) => c.id === focus),
            ),
          );
        }
      })
      .catch((e) => {
        if (!disposed) setError(String(e));
      })
      .finally(() => {
        if (!disposed) setBusy(false);
      });
    return () => {
      disposed = true;
    };
  }, [path, offset, focus, versionId]);
  useEffect(() => {
    if (!versionId) return;
    let disposed = false,
      url = '';
    setPdf('');
    void (async () => {
      const r = await fetch('/api/' + path + '/pdf', { headers: await authHeaders() });
      if (!r.ok) throw new Error('Original PDF unavailable.');
      url = URL.createObjectURL(await r.blob());
      if (!disposed) setPdf(url);
      else URL.revokeObjectURL(url);
    })().catch((e) => {
      if (!disposed) setError(String(e));
    });
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path, versionId]);
  const chunk = chunks[index];
  const spans = chunk?.sourceSpans;
  const warnings = chunk
    ? [
        ...new Set([
          ...(chunk.warnings || []),
          ...contextSignals(chunk.content),
          ...((chunk.kind === 'child' ? chunk.tokenCount > 500 : chunk.tokenCount > 2000)
            ? ['OVERSIZED_BLOCK_REVIEW']
            : []),
          ...(chunks.some(
            (c) =>
              c.id !== chunk.id &&
              c.kind === chunk.kind &&
              c.content.trim() === chunk.content.trim(),
          )
            ? ['DUPLICATE_CONTENT_ON_LOADED_PAGE']
            : []),
          ...(/\t|\|/.test(chunk.content) ? ['TABLE_STRUCTURE_REVIEW'] : []),
        ]),
      ]
    : [];
  return (
    <section>
      <h2>Chunk inspector</h2>
      {fullPreview && pdf && chunk && (
        <DocumentPreview
          url={pdf}
          mime="application/pdf"
          filename="source.pdf"
          title="Original knowledge source"
          page={chunk.pageStart}
          onClose={() => setFullPreview(false)}
        />
      )}
      <p>
        Inspecting registered source version {versionId || '—'}. Automated diagnostics
        identify review candidates; they are not verified medical issues.
      </p>
      {busy && <p role="status">Loading chunks…</p>}
      {error && <p role="alert">{error}</p>}
      {!versionId && <p>Select a document in Documents first.</p>}
      <div className="studio-form-grid">
        <label>
          Filter loaded chunks
          <input value={filter} onChange={(e) => setFilter(e.target.value)} />
        </label>
        <div>
          Chunk kind
          <SearchSelect
            label="Chunk kind"
            value={kind}
            onChange={setKind}
            options={[{ value: 'all', label: 'All' }, 'parent', 'child']}
          />
        </div>
      </div>
      <div className="studio-inspector">
        <aside>
          {chunks.map(
            (c, i) =>
              (kind === 'all' || c.kind === kind) &&
              c.content.toLowerCase().includes(filter.toLowerCase()) && (
                <button key={c.id} aria-pressed={index === i} onClick={() => setIndex(i)}>
                  {c.kind} · p.{c.pageStart} · {c.tokenCount} tokens
                </button>
              ),
          )}
        </aside>
        <article>
          {pdf && chunk ? (
            <>
              <PdfPage url={pdf} page={chunk.pageStart} />
              <button onClick={() => setFullPreview(true)}>Open full original</button>
              <a href={pdf} download="source.pdf">
                Download original PDF
              </a>
            </>
          ) : (
            <p>No original PDF loaded.</p>
          )}
        </article>
        <article>
          {chunk ? (
            <>
              <h3>
                {chunk.kind} · pages {chunk.pageStart}–{chunk.pageEnd}
              </h3>
              <p>
                {chunk.tokenCount.toLocaleString()} tokens · {chunk.blockIds.length}{' '}
                source blocks
              </p>
              <button disabled={index === 0} onClick={() => setIndex(index - 1)}>
                Previous chunk
              </button>
              <button
                disabled={index === chunks.length - 1}
                onClick={() => setIndex(index + 1)}
              >
                Next chunk
              </button>
              {chunk.parentChunkId && (
                <button onClick={() => setFocus(chunk.parentChunkId!)}>
                  Go to parent
                </button>
              )}
              <p className="studio-passage">{chunk.content}</p>
              <h4>Source offsets</h4>
              {spans?.length ? (
                spans.map((s, i) => (
                  <p key={i}>
                    {s.sourceBlock}: characters [{s.start}, {s.end}) · pages {s.pageStart}
                    –{s.pageEnd}
                  </p>
                ))
              ) : (
                <p>
                  Offsets unavailable in this legacy/API artifact. They have not been
                  inferred.
                </p>
              )}
              <h4>Automated diagnostics</h4>
              {warnings.length ? (
                <ul>
                  {warnings.map((w) => (
                    <li key={w}>{w.replaceAll('_', ' ').toLowerCase()}</li>
                  ))}
                </ul>
              ) : (
                <p>
                  No automated flags on this chunk. This does not verify medical
                  completeness.
                </p>
              )}
              <Debug value={chunk} />
            </>
          ) : (
            <p>No extracted chunks yet.</p>
          )}
        </article>
      </div>
      <button
        disabled={!offset}
        onClick={() => {
          setFocus('');
          setOffset(Math.max(0, offset - 30));
        }}
      >
        Previous chunk page
      </button>
      <button
        disabled={chunks.length < 30}
        onClick={() => {
          setFocus('');
          setOffset(offset + 30);
        }}
      >
        Next chunk page
      </button>
    </section>
  );
}
