# Phase 2: local-first ingestion with optional free-tier synchronization

Phase 2 runs extraction, orchestration, checkpoints and development search on your computer. Cloud synchronization is optional, disabled by default in the cloud configuration, and never upgrades a plan or activates billing. No Containers, Workflows, new Queues, paid VPS or mandatory subscription is introduced. The Phase 1 Dockerfile remains unused.

## Implemented architecture

```text
Local PDF → streaming SHA-256 → content-addressed original
         → SQLite job + serial page plan
         → bounded Docling / RapidOCR ONNX subprocesses
         → checksummed filesystem artifacts + SQLite batch checkpoints
         → existing exact-token hierarchical chunker
         → local review + offline BGE search
         → OPTIONAL explicit sync:
           private R2 parts → D1 draft chunks → Workers AI → Vectorize
           → vector visibility receipts → review_required → manual approval
```

The same Hono Worker, Firebase/OIDC authentication, administrator UID allowlist, knowledge D1/R2 bindings, embedding interface, chunker and publication safeguards are reused. Existing patient databases and report buckets are separate. There is no patient-chat integration or Phase 3 retrieval work.

Local state uses Node's built-in SQLite, WAL with FULL synchronous commits, an exclusive process lock, atomically renamed/fsynced JSON files, and per-batch content hashes. Completed batches survive process restarts. A dead process lock is recoverable; a live lock prevents a second document or synchronization runner in the same state directory. Cancellation can be requested from a second CLI process. The subprocess supervisor checks cancellation, elapsed time and Linux RSS approximately every 200 ms; an unresponsive child is terminated. This is a best-effort RSS supervisor, not an operating-system hard memory sandbox.

Defaults are two pages/batch, one document, serial batches, 100 pages, 512 MiB/source, 8 MiB/artifact, 3 GiB child RSS, and 300 seconds/batch. These are configurable resource budgets, not the old 20-page/200-chunk caps. There is no fixed total chunk cap. Benchmark results below cover up to 100 simple native pages, so increase limits gradually for a different document type. The old bounded HTTP parser/Phase 1 path is retained for compatibility with `--legacy`.

The manifest merges ordered **references** to verified batches rather than assembling the whole book in memory. Canonical blocks and units are preserved. Heading context carries into the next batch when no new heading is present. Tables that touch a batch continuation are preserved as extracted fragments and flagged for review; this is not a proven semantic reconstruction of arbitrary cross-page tables. Oversized atomic blocks still fail rather than truncating qualifiers; use smaller page batches or editorial segmentation. Shorter batches cannot fix an individually oversized source block.

## Setup and first ingestion

Use Node **24** (the tested runtime), pnpm, Python 3.11, and Linux or WSL. Node's `node:sqlite` currently prints an experimental warning. Models need a one-time download; subsequent offline operation requires no API key, server or Cloudflare account.

```bash
pnpm install
uv venv --python 3.11 services/document-parser/.venv
uv pip install --python services/document-parser/.venv/bin/python \
  -r services/document-parser/requirements-dev.txt --torch-backend cpu
export BEAN_KNOWLEDGE_PYTHON="$PWD/services/document-parser/.venv/bin/python"
```

Copy and edit metadata to match **your actual source and processing rights**. Do not reuse the NIDDK title/license for a different book. No book scraping or paywall access is performed.

```bash
# First run only, explicitly permit open-source model downloads if not cached:
pnpm knowledge:ingest --file /path/to/approved.pdf \
  --metadata /path/to/metadata.json --state .bean-knowledge --allow-model-downloads

# Offline is the default once models exist:
pnpm knowledge:ingest --file /path/to/approved.pdf \
  --metadata /path/to/metadata.json --state .bean-knowledge
```

The command prints a job ID. State lives under `.bean-knowledge` (ignored by Git), with originals deduplicated by SHA-256. Keep that directory on persistent local storage; `/tmp` is only appropriate for disposable tests. Back it up as a unit. Never put patient records into shared knowledge ingestion; rights and no-patient-data attestations are mandatory. These attestations are not an automated PHI detector.

Example optional `resources.json`:

```json
{
  "batchPages": 2,
  "maxPages": 100,
  "maxBytes": 536870912,
  "maxArtifactBytes": 8388608,
  "timeoutMs": 300000,
  "maxRssMiB": 2048
}
```

Pass it with `--config resources.json` on first ingestion. Processing settings are immutable for that job. A changed batch/chunk recipe needs a separate job; a changed cloud extraction for an already registered source version requires a new named source version. Keep edition/year metadata factual. The Python executable is stored in the job config; retain that environment when resuming.

## Durable CLI operations

```bash
pnpm knowledge:ingest status   --state .bean-knowledge --job JOB_ID
pnpm knowledge:ingest failures --state .bean-knowledge --job JOB_ID
pnpm knowledge:ingest resume   --state .bean-knowledge --job JOB_ID
pnpm knowledge:ingest retry    --state .bean-knowledge --job JOB_ID
pnpm knowledge:ingest cancel   --state .bean-knowledge --job JOB_ID
pnpm knowledge:ingest estimate --state .bean-knowledge --job JOB_ID
pnpm knowledge:ingest cleanup  --state .bean-knowledge --job JOB_ID
```

`resume` reuses verified completed extraction/chunk batches. `retry` additionally retries failed batches. A failed chunking step reuses its completed extraction checkpoint. Corrupt checkpoints are detected and reported rather than silently trusted. Cancellation stops the active subprocess and prevents review completion; create a new source version/job to restart deliberately. `cleanup` removes temporary/query/embedding input files but preserves sources, checkpoints, canonical content and citations. Unreferenced source blobs left by failed registration are not automatically deleted; inspect them before manual cleanup.

Model cache misses in offline mode report `PARSER_FAILED_CHECK_MODELS_AND_PDF`; verify the PDF and populate the model cache with an explicitly permitted setup run. The offline child blocks network connections and sets Hugging Face offline flags. Missing model weights cannot be generated offline.

## Fully offline development retrieval

```bash
pnpm knowledge:ingest embed --state .bean-knowledge --job JOB_ID
# Inspect original PDF, extracted artifacts, warnings and page provenance first:
pnpm knowledge:ingest review --state .bean-knowledge --job JOB_ID \
  --notes 'Reviewed original, license, extraction and page provenance for development.'
pnpm knowledge:ingest search --state .bean-knowledge --job JOB_ID \
  --query 'What does the glomerular filtration rate measure?'
```

Offline BGE embeddings are pinned to the existing model revision and cached by **model identity plus exact retrieval text** in SQLite. They are generated in bounded groups, and queries scan local batches while retaining only top results. Canonical content is deduplicated in a local content table; separate chunk/provenance rows preserve different page citations. The local review is tied to the manifest hash. Results are untrusted source data with page citations, not validated clinical answers.

Local vectors are never uploaded as production embeddings. Cloud sync invokes the existing Workers AI BGE adapter; its identity is separate even though the model family/dimension count is similar.

## Optional Cloudflare synchronization

**A free allowance is not a no-billing guarantee.** [R2 setup requires a subscription checkout](https://developers.cloudflare.com/r2/get-started/), despite its included usage. If this conflicts with your zero-budget policy, stay fully local. This implementation does not perform the checkout, enable R2, change plans, create resources or deploy anything.

For an already approved account with existing knowledge resources:

1. Keep Workers on Free and verify the account's actual plan and usage. Do not enable any automatic paid upgrade. Check whether R2 billing activation is acceptable separately.
2. Retain the separate knowledge D1 ID, private R2 bucket and BGE-cls Vectorize index from Phase 1. Keep public bucket access off.
3. Apply **knowledge** migrations, not patient migrations, to the knowledge database. `0002_married_ender_wiggin.sql` adds synchronization receipts, sessions and budget state.
4. Set `KNOWLEDGE_CLOUD_SYNC_ENABLED=true` only after the above review. Preserve existing Firebase/OIDC settings and `KNOWLEDGE_ADMIN_UIDS`.
5. Reconcile shared account usage, then run explicit synchronization. No automatic publication occurs.

Setup commands are instructions, not actions run against the cloud in this implementation:

```bash
pnpm --filter @kidney/api exec wrangler d1 migrations apply bean-knowledge --remote \
  --config wrangler.knowledge.jsonc
pnpm --filter @kidney/api exec wrangler deploy --config wrangler.knowledge.jsonc --dry-run
# Actual deployment requires separate explicit approval.
```

An example `account-baseline.json` (replace the timestamp with the actual current UTC observation time and zeros with usage **elsewhere in the same account**, including Bean's existing application; do not reset this feature's own ledger):

```json
{
  "observedAt": "2026-12-22T10:00:00Z",
  "threshold": 0.8,
  "reserve": 0.5,
  "baseline": {
    "workerRequests": 0,
    "d1Reads": 0,
    "d1Writes": 0,
    "d1Bytes": 0,
    "d1DatabaseBytes": 0,
    "aiNeurons": 0,
    "r2Bytes": 0,
    "r2ClassA": 0,
    "r2ClassB": 0,
    "vectorStoredDimensions": 0,
    "vectorQueriedDimensions": 0
  }
}
```

```bash
export BEAN_AUTH_TOKEN='your-short-lived-Firebase-or-OIDC-token'
pnpm knowledge:ingest budget --api https://YOUR_API \
  --baseline account-baseline.json
pnpm knowledge:ingest budget --api https://YOUR_API
pnpm knowledge:ingest sync --state .bean-knowledge --job JOB_ID --api https://YOUR_API
pnpm knowledge:ingest cloud-status --state .bean-knowledge --job JOB_ID --api https://YOUR_API
# To cancel both copies, supply --api; local-only cancellation cannot reach a disconnected cloud:
pnpm knowledge:ingest cancel --state .bean-knowledge --job JOB_ID --api https://YOUR_API
```

Originals and extraction artifacts upload as content-addressed parts of at most **1 MiB**, with checksums and per-part receipts. R2 manifests describe how to reassemble an original locally; the Worker never assembles the entire PDF. Chunk requests contain at most two chunks. Page batches remain local and can be much larger than a single Worker operation.

D1 receipts persist every confirmed upload/chunk/index stage. Completed embeddings are cached individually in R2 by model/text hash. Successful Vectorize mutations are not repeated just to poll visibility. Per-batch leases prevent simultaneous inference attempts. A request that may have succeeded externally but produced no durable receipt is reported as uncertain. After checking provider usage and visibility, `sync ... --accept-uncertain` permits a deliberate retry; it may repeat an unconfirmed external operation. Exactly-once billing across a network failure is not promised.

On a quota pause, extraction is retained and the local job records `paused`. Refresh the account baseline after the relevant provider reset, or free verified capacity, then rerun `sync` with the same job/state/API. Capacity quotas do not reset with the calendar. Stored data is not thrown away to make an ingestion appear successful. Only one cloud synchronization is admitted at a time; cancel abandoned sessions to release that slot.

After all expected source parts, artifacts, chunks and visible child vectors are confirmed, the source becomes `review_required`. Use the existing protected `/documents/:versionId/publish` operation only after reviewing the source and extraction. Local review never substitutes for cloud approval. Partial, cancelled, retired and foreign-model sources remain unavailable to production retrieval.

For retired sources, `POST /api/admin/knowledge/documents/:versionId/prune-retired-vectors` deletes a bounded group of vectors and verifies deletion while retaining canonical text and citation metadata. Repeat until complete. Verified removals credit stored-vector headroom. Shared source blobs and embedding caches are retained; deleting them safely needs reference-aware garbage collection and is not automatic.

## Free-tier allowances and accounting limits

Checked against official documentation on 2026-12-22:

| Resource    | Documented allowance                                                                                                | Application treatment                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Workers     | [100,000 requests/day, 10 ms CPU/invocation](https://developers.cloudflare.com/workers/platform/pricing/)           | Small serial requests; request estimates plus shared-app baseline           |
| D1          | [5M rows read/day, 100k written/day, 5 GB account storage](https://developers.cloudflare.com/d1/platform/pricing/)  | Conservative per-operation charges; existing patient usage must be included |
| D1 database | [500 MB/database on Free; 50 queries/invocation](https://developers.cloudflare.com/d1/platform/limits/)             | Separate capacity counter; small writes; bounded retrieval candidate loop   |
| Workers AI  | [10,000 neurons/day; resets 00:00 UTC](https://developers.cloudflare.com/workers-ai/platform/pricing/)              | Token counts plus conservative neuron estimate; no implicit paid fallback   |
| Vectorize   | [5M stored dimensions, 30M queried dimensions/month](https://developers.cloudflare.com/vectorize/platform/pricing/) | Capacity preflight, per-batch reservations, conservative search estimates   |
| R2 Standard | [10 GB-month, 1M Class A and 10M Class B operations/month](https://developers.cloudflare.com/r2/pricing/)           | Storage and operation estimates; no Infrequent Access tier                  |

At 768 dimensions, the entire 5M-dimension allowance holds approximately 6,510 vectors before other account usage. The default 80% threshold with 50% reserved for uncertainty/other application activity makes only **30% of the allowance** available to this pipeline (about 1,953 vectors before the baseline). This intentionally prevents treating the whole account quota as a private ingestion budget. Documents that cannot fit remain local; there is no upgrade path executed by the application.

Workers AI uses neurons, while model documentation publishes token pricing. The `0.02 neurons/token` conversion is a conservative **estimate**, not a provider usage meter or guaranteed upper bound. Search reserves extra headroom for retries. D1 reads/writes, storage/index overhead and queried vector dimensions are estimates too; reconcile with Cloudflare analytics. R2 storage is treated as a conservative high-water byte capacity rather than an exact GB-month integral. Monthly period labels use UTC calendar months; verify that they align with the actual provider allowance/billing period before reconciling a new month. If they differ, keep cloud synchronization paused rather than resetting the ledger early.

Baselines older than 24 hours are rejected, and periodic resets require a current-period baseline. The application's own ledger is preserved when updating the external baseline. Shared traffic after a snapshot is covered only by reserved headroom; existing patient API traffic is not automatically metered into this ledger. Therefore **these controls cannot guarantee zero billing**, particularly on an already paid account or an R2 subscription with overage billing. The only mode with no cloud billing dependency is fully local mode.

## Measured benchmarks and validation

The [machine-readable results](phase-2-benchmark-results.json) record actual serial CPU-only extraction of generated CC0 native PDF fixtures, with cached Docling/ONNX models. No medical textbook contents were committed.

| Pages |  Elapsed | Peak parser RSS | Artifact disk | Chunks | Completed batches |
| ----: | -------: | --------------: | ------------: | -----: | ----------------: |
|    20 |  55.20 s |   1,659,352 KiB | 105,005 bytes |     40 |                 4 |
|    50 | 146.04 s |   1,659,876 KiB | 272,894 bytes |    100 |                10 |
|   100 | 308.96 s |   1,659,912 KiB | 571,205 bytes |    200 |                20 |

Per-document artifact disk excludes the shared SQLite database and original copies; the JSON report also records final aggregate state disk for all three runs.

Resume checks took about 5–8 ms and repeated no extraction attempts. Model downloads were excluded. These are simple repeated native layouts, not scanned textbooks or a clinical accuracy evaluation. Wall times were measured on a developer machine without CPU isolation. The prior scanned-PDF test still runs, but there is no 100-page scan, complex multi-column chapter or table-heavy production capacity claim. Embedding/indexing/cloud elapsed times are explicitly **unmeasured** in this benchmark; the report distinguishes calculated cloud estimates from measured local resource use.

```bash
pnpm knowledge:benchmark --python "$BEAN_KNOWLEDGE_PYTHON" \
  --state /tmp/bean-benchmark --batch-pages 5
pnpm test:knowledge
pnpm typecheck
pnpm lint
pnpm test
cd services/document-parser
KNOWLEDGE_PROOF_PDF=/tmp/bean-knowledge-source.pdf .venv/bin/python -m pytest tests -q
```

The full regression run passed 333 tests (42 optional/live tests skipped). Focused knowledge tests cover more than 20 pages/200 chunks, reopening SQLite, failed-batch retry, corrupt checkpoints, dead/live locks, cancellation, budget resets/reserves, idempotent sync, partial indexing, embedding-cache recovery, uncertain requests, authorization, publication gating and separate patient resources. All six Python tests passed, including real native extraction, page-range checkpoint reuse and scanned OCR. The real public NIDDK proof also completed the new offline CLI, cached BGE embeddings, explicit local review and citation-bearing local semantic search. The actual synchronization CLI passed against local D1/R2 and vector emulation, reaching cloud review readiness without automatic publication.

## Files and remaining verification

- `scripts/knowledge/{local,cli,sync,benchmark,legacy-ingest}.ts` and `scripts/ingest-document.ts`: durable local CLI and retained legacy path.
- `services/document-parser/app/{extract,local_tools}.py`: bounded range extraction, streaming hashes, offline inspection and embeddings.
- `packages/knowledge/src/budget.ts`: allowances, resets, reservations and estimates; existing chunk/embedding modules remain shared.
- `apps/api/src/services/knowledge/free-sync.ts`, knowledge routes/schema/migration and adapters: small protected sync operations, receipts, budget CAS, cached embeddings and vector cleanup.
- Package scripts, CLI typecheck config, environment/config examples, tests and benchmark documentation.

No remote deployment, billing activation, paid resource provisioning, cloud inference or real Vectorize mutation was performed. Account-backed checks remain manual: actual Workers Free CPU limits with Firebase verification, D1 query/row usage, real model neuron use, Vectorize visibility and quotas, R2 billing settings, and the account's monthly reset boundary. Run them only against explicitly approved existing free-tier resources.

The durable local foundation is ready for further evaluation. Phase 3 hybrid retrieval, a full admin UI, automatic research ingestion and patient-chat integration remain unimplemented.
