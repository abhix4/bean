import { SearchSelect } from '../../ui/SearchPicker';
import { LocalDocumentProcessor } from './LocalDocumentProcessor';
import { useEffect, useState } from 'react';
import { request, post } from '../medical/client';
import { MetadataFields, DocumentEditor, Records, Debug, type Row } from './StudioPanels';
import { ChunkInspector } from './ChunkInspector';
import {
  registrationSchema,
  type Registration,
} from '../../../../../packages/knowledge/src/types';
import './studio.css';

const base = 'admin/knowledge/';
function Json({ value }: { value: unknown }) {
  return (
    <>
      <Records value={Array.isArray(value) ? value : [value]} />
      <Debug value={value} />
    </>
  );
}
export function KnowledgeStudio() {
  const [tab, setTab] = useState('Overview');
  const [overview, setOverview] = useState<Row>();
  const [documents, setDocuments] = useState<Row[]>([]);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<unknown>();
  const [metadata, setMetadata] = useState(
    JSON.stringify(
      {
        topics: [],
        title: '',
        publisher: '',
        sourceType: 'textbook',
        sourceUrl: 'https://',
        license: '',
        licenseUrl: 'https://',
        version: '1',
        rightsConfirmed: true,
        containsPatientData: false,
      },
      null,
      2,
    ),
  );
  const [file, setFile] = useState<File>();
  const [rights, setRights] = useState(false);
  const [notes, setNotes] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState('hybrid');
  const [topK, setTopK] = useState(5);
  const [rerank, setRerank] = useState(false);
  const [expand, setExpand] = useState(true);
  const [topic, setTopic] = useState('');
  const metadataCheck = registrationSchema.safeParse(JSON.parse(metadata));
  const metadataIssues = metadataCheck.success ? [] : metadataCheck.error.issues;
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }
  async function reload() {
    const [o, d] = await Promise.all([
      request<Row>(base + 'overview'),
      request<{ data: Row[] }>(base + 'documents?limit=30&offset=' + offset),
    ]);
    setOverview(o);
    setDocuments(d.data);
  }
  useEffect(() => {
    void run(reload);
  }, [offset]);
  async function action(name: string) {
    await run(async () => {
      setResult(
        await request(
          base + 'documents/' + selected + '/' + name,
          post(
            name === 'publish' ? { reviewedSourceAndExtraction: reviewed, notes } : {},
          ),
        ),
      );
      await reload();
    });
  }
  if (error.includes('administrator access'))
    return (
      <main className="knowledge-studio">
        <h1>Knowledge Studio</h1>
        <p role="alert">Permission denied. {error}</p>
        <a href="/">Return to Bean</a>
      </main>
    );
  return (
    <main className="knowledge-studio">
      <header>
        <a href="/">Bean</a>
        <div>
          <h1>Knowledge Studio</h1>
          <p>Private medical knowledge · Local administration</p>
        </div>
        <button onClick={() => void run(reload)}>Refresh</button>
      </header>
      <nav aria-label="Studio sections">
        {['Overview', 'Documents', 'Ingestion', 'Chunks', 'Retrieval', 'Evaluation'].map(
          (name) => (
            <button
              aria-pressed={tab === name}
              key={name}
              onClick={() => {
                setTab(name);
                setResult(undefined);
              }}
            >
              {name}
            </button>
          ),
        )}
      </nav>
      {busy && <p role="status">Loading…</p>}
      {error && (
        <p role="alert" className="studio-error">
          {error}
        </p>
      )}
      {tab === 'Overview' && (
        <section>
          <h2>Collection activity</h2>
          {overview ? (
            <>
              <p>
                Measured database counts and recent activity. Ready documents are
                published; review_required documents await review.
              </p>
              <div className="studio-stats">
                {[
                  ['Documents', String((overview.documents as Row[])?.[0]?.count ?? '—')],
                  [
                    'Parent chunks',
                    String(
                      (overview.chunks as Row[])?.find((r) => r.kind === 'parent')
                        ?.count ?? 0,
                    ),
                  ],
                  [
                    'Child chunks',
                    String(
                      (overview.chunks as Row[])?.find((r) => r.kind === 'child')
                        ?.count ?? 0,
                    ),
                  ],
                  [
                    'Local indexed embeddings',
                    String((overview.embeddings as Row)?.count ?? '—'),
                  ],
                ].map(([label, value]) => (
                  <article key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </article>
                ))}
              </div>
              <div className="studio-grid">
                {[
                  'documents',
                  'states',
                  'chunks',
                  'embeddings',
                  'jobs',
                  'events',
                  'audit',
                ].map((key) => (
                  <article key={key}>
                    <h3>
                      {
                        (
                          {
                            documents: 'Document inventory',
                            states: 'Publication states',
                            chunks: 'Chunk inventory',
                            embeddings: 'Embedding inventory',
                            jobs: 'Recent ingestion jobs',
                            events: 'Processing events and warnings',
                            audit: 'Administrative audit',
                          } as Record<string, string>
                        )[key]
                      }
                    </h3>
                    <Json value={overview[key]} />
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p>No overview loaded. Check API configuration and administrator access.</p>
          )}
        </section>
      )}
      {tab === 'Documents' && (
        <section>
          <h2>Source library</h2>
          <p>
            Register authorized shared medical references only. Metadata follows the
            existing registration schema.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                if (!file || !rights)
                  throw new Error(
                    'Choose a PDF and confirm rights and absence of patient data.',
                  );
                const form = new FormData();
                form.set('file', file);
                form.set('metadata', metadata);
                const registered = await request<{ version: { id: string } }>(
                  base + 'documents',
                  { method: 'POST', body: form },
                );
                setResult(registered);
                setSelected(registered.version.id);
                await reload();
              });
            }}
          >
            <label>
              Original PDF
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
            <MetadataFields
              value={JSON.parse(metadata) as Registration}
              onChange={(v) => setMetadata(JSON.stringify(v))}
            />
            <label>
              <input
                type="checkbox"
                checked={rights}
                onChange={(e) => setRights(e.target.checked)}
              />{' '}
              I have authorization to import this source and it contains no patient data.
            </label>
            {metadataIssues.length > 0 && (
              <p role="status">
                Complete the required fields:{' '}
                {[
                  ...new Set(
                    metadataIssues.map(
                      (issue) =>
                        ({
                          sourceUrl: 'Source URL (complete HTTPS link)',
                          licenseUrl: 'License URL (complete HTTPS link)',
                          title: 'Title',
                          publisher: 'Publisher',
                          version: 'Version',
                          license: 'License',
                        })[String(issue.path[0])] ?? String(issue.path[0]),
                    ),
                  ),
                ].join(', ')}
                .
              </p>
            )}
            <button disabled={busy || !rights || !file || !metadataCheck.success}>
              Register draft
            </button>
          </form>
          {!documents.length && <p>No documents on this page.</p>}
          {documents.map((d) => (
            <article key={String(d.id)}>
              <button
                onClick={() => {
                  setSelected(String(d.id));
                  setReviewed(false);
                  setNotes('');
                }}
              >
                {String(JSON.parse(String(d.metadata_json)).title)} · v{String(d.version)}{' '}
                ·{' '}
                {(
                  {
                    ready: 'published',
                    uploaded: 'draft',
                    review_required: 'review',
                  } as Record<string, string>
                )[String(d.state)] || String(d.state)}{' '}
                · {String(d.id).slice(0, 12)}
              </button>
              <Debug value={d} />
            </article>
          ))}
          <button disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 30))}>
            Previous documents
          </button>
          <button disabled={documents.length < 30} onClick={() => setOffset(offset + 30)}>
            Next documents
          </button>
          {selected && (
            <LocalDocumentProcessor
              key={'process-' + selected}
              id={selected}
              state={String(
                documents.find((d) => d.id === selected)?.state ?? 'uploaded',
              )}
              onComplete={reload}
            />
          )}
          {selected && (
            <DocumentEditor
              key={selected}
              id={selected}
              onChange={async () => {
                setReviewed(false);
                setNotes('');
                await reload();
              }}
            />
          )}
          {selected && (
            <article>
              <h3>Selected version {selected.slice(0, 12)}</h3>
              <label>
                Review notes
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                />{' '}
                I reviewed the original source and extraction.
              </label>
              <button
                disabled={
                  busy ||
                  !reviewed ||
                  notes.trim().length < 10 ||
                  documents.find((d) => d.id === selected)?.state !== 'review_required'
                }
                onClick={() => void action('publish')}
              >
                Publish reviewed version
              </button>
              <button disabled={busy} onClick={() => void action('retire')}>
                Retire version
              </button>
            </article>
          )}
        </section>
      )}
      {tab === 'Ingestion' && (
        <section>
          <h2>Local ingestion</h2>
          <details>
            <summary>Local CLI handoff</summary>
            <p>
              Hierarchical v3 is the provisional development default. The Worker does not
              run Python. Local CLI jobs and checkpoints remain in their existing state
              directory.
            </p>
            <pre>
              pnpm knowledge:ingest ingest --file /absolute/source.pdf --metadata
              /absolute/metadata.json --state /absolute/state{'\n'}pnpm knowledge:ingest
              status --state /absolute/state --job JOB_ID{'\n'}pnpm knowledge:ingest
              resume --state /absolute/state --job JOB_ID{'\n'}pnpm knowledge:ingest retry
              --state /absolute/state --job JOB_ID{'\n'}pnpm knowledge:ingest cancel
              --state /absolute/state --job JOB_ID
            </pre>
            <p>
              For small PDFs, use Process locally under Documents. For larger documents,
              run commands in a local terminal. Recipe configuration uses the existing CLI
              --config option. Registration alone does not start extraction or
              synchronization.
            </p>
          </details>
          <Json value={{ jobs: overview?.jobs, events: overview?.events }} />
          {selected && (
            <>
              <button disabled={busy} onClick={() => void action('retry')}>
                Retry selected API ingestion
              </button>
              <button disabled={busy} onClick={() => void action('verify')}>
                Verify selected index
              </button>
            </>
          )}
        </section>
      )}
      {tab === 'Chunks' && <ChunkInspector versionId={selected} />}
      {tab === 'Retrieval' && (
        <section>
          <h2>Retrieval playground</h2>
          <p>Evidence sufficiency is an engineering signal, never clinical confidence.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const modes =
                  mode === 'compare' ? ['vector', 'keyword', 'hybrid'] : [mode];
                const reports = await Promise.all(
                  modes.map(async (m) => ({
                    mode: m,
                    report: await request(
                      base + 'search',
                      post({
                        query,
                        limit: topK,
                        debug: true,
                        options: {
                          mode: m,
                          rerank: rerank ? 'lexical' : 'none',
                          expandParents: expand,
                          ...(topic ? { topic } : {}),
                        },
                      }),
                    ),
                  })),
                );
                setResult(reports);
              });
            }}
          >
            <label>
              Medical question
              <textarea
                required
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div>
              Mode
              <SearchSelect
                label="Mode"
                value={mode}
                onChange={setMode}
                options={['vector', 'keyword', 'hybrid', 'compare']}
              />
            </div>
            <label>
              Top K
              <input
                type="number"
                min={1}
                max={10}
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value))}
              />
            </label>
            <label>
              Topic filter
              <input value={topic} onChange={(e) => setTopic(e.target.value)} />
            </label>
            <label>
              <input
                type="checkbox"
                checked={rerank}
                onChange={(e) => setRerank(e.target.checked)}
              />{' '}
              Lexical reranking
            </label>
            <label>
              <input
                type="checkbox"
                checked={expand}
                onChange={(e) => setExpand(e.target.checked)}
              />{' '}
              Expand parents
            </label>
            <button disabled={busy}>Run retrieval</button>
          </form>
        </section>
      )}
      {tab === 'Evaluation' && (
        <section>
          <h2>Local evaluation CLI</h2>
          <p>
            Use the existing versioned development and held-out datasets and offline
            evaluation scripts. No evaluation runs from this studio. Engineering
            evaluation is separate from clinical validation.
          </p>
          <pre>
            pnpm knowledge:experiment --corpus /absolute/reviewed-corpus.json --output
            /absolute/new-development-run --stage development
          </pre>
          <p>
            See docs/knowledge/phase-3.md for the established evaluation workflow. Keep
            held-out judgments separate from tuning.
          </p>
        </section>
      )}
      {result !== undefined && (
        <section aria-label="Operation results">
          <h2>Results</h2>
          <SearchResults value={result} />
        </section>
      )}
    </main>
  );
}

function SearchResults({ value }: { value: unknown }) {
  if (
    !Array.isArray(value) ||
    !value.every((v) => v && typeof v === 'object' && 'report' in v)
  )
    return <Json value={value} />;
  return (
    <div className="studio-grid studio-comparison">
      {value.map((v, i) => {
        const report = v.report as {
          data: {
            chunkId: string;
            content: string;
            relevanceScore: number;
            source: {
              title: string;
              pageStart: number;
              pageEnd: number;
              sourceUrl: string;
              version: string;
            };
          }[];
          evidence: unknown;
          debug: unknown;
        };
        return (
          <article key={i}>
            <h3>{String(v.mode)}</h3>
            <Records value={[report.evidence]} />
            {report.data.map((r, index) => (
              <article key={r.chunkId}>
                <h4>
                  #{index + 1} · {r.source.title}
                </h4>
                <p>
                  Score {r.relevanceScore.toPrecision(4)} · version {r.source.version} ·
                  pages {r.source.pageStart}–{r.source.pageEnd}
                </p>
                <p className="studio-passage">{r.content}</p>
                <a href={r.source.sourceUrl} target="_blank" rel="noreferrer">
                  Source citation
                </a>
                <Debug value={r} />
              </article>
            ))}
            {!report.data.length && <p>No eligible passages retrieved.</p>}
            <Debug value={report.debug} />
          </article>
        );
      })}
    </div>
  );
}
