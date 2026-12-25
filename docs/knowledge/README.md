# Medical knowledge engine — Phase 1

For the current default CLI and local-first ingestion, see [Phase 2](phase-2-local.md). The commands below describe the retained legacy proof path.

Phase 1 adds a developer-facing curated knowledge ingestion and semantic retrieval path. It does not change Bean's conversational model or connect medical knowledge to patient chat yet.

## Architecture and boundaries

The existing application is a pnpm monorepo: React/Vite web, Hono Cloudflare Worker API, Firebase/OIDC authentication, Drizzle/D1 patient records, private R2 patient reports, Gemini extraction/chat, and a report-processing Queue. Knowledge administration reuses the API authentication, request rate limit, error responses and coding conventions. There is no new chat model or external hosted infrastructure.

```mermaid
flowchart LR
  A[Admin CLI + approved PDF] --> B[Bean API /api/admin/knowledge]
  A --> C[Local FastAPI / Docling]
  C --> D[Page-level extraction artifact]
  D --> B
  B --> E[Dedicated knowledge R2]
  B --> F[Dedicated knowledge D1]
  B --> G[Workers AI embeddings]
  G --> H[Dedicated Vectorize index]
  H --> I[Search + D1 publication check]
  F --> I
  I --> J[Source passage + citation]
```

`packages/knowledge` owns schemas, tokenizer, deterministic chunking, embedding contracts and citation membership checks. `apps/api/src/services/knowledge` owns persistence and Cloudflare adapters. `services/document-parser` runs Docling in Python; its independent authentication is required even on localhost. No patient repository or patient R2 bucket is used by knowledge ingestion. Administrators must explicitly attest processing rights and absence of patient data. This is an administrative control, not an automated PHI detector.

Phase 1 uses a bounded synchronous indexing request after asynchronous local extraction. The local parser stores checkpoints/artifacts on local disk; the CLI sends the bounded result to the Worker, which persists originals, extraction JSON/Markdown, a manifest and a validation report in knowledge R2. Phase 2 will move orchestration/checkpoints to Workflows and large artifacts directly between Containers/R2.

## Data and migration

The separate `KNOWLEDGE_DB` has all twelve requested foundational tables: sources, documents, versions, chunks, topics, chunk-topic links, ingestion jobs/events, reviews, retrieval logs, evaluation cases/results. Evaluation tables reserve the future contract; no clinical evaluation system is claimed. A thirteenth `knowledge_dev_vectors` table supports the explicitly enabled local proof only.

Use `apps/api/knowledge.drizzle.config.ts` and `apps/api/knowledge-migrations`. Do not run this migration against patient `DB`. Existing patient migrations stay unchanged. Fresh knowledge migration has foreign keys and indexes; document/version pairs are unique, checksum indexed, IDs deterministic. Duplicate uploads of the same document/version/content reuse that version. A new named version may reuse original bytes, allowing extraction/model migrations without changing a PDF.

All `:id` parameters below are **document version IDs**, returned by registration. Source metadata is immutable per version. New publication atomically retires any previously active version of the same document.

## Local setup: no Cloudflare account required

Node 22.13+, pnpm, Python 3.11 and `uv` are needed. Models download on first use; allow several GB of disk and several GB of free RAM. Use approved public documents only. Development state is isolated under `/tmp`.

```bash
pnpm install
uv venv --python 3.11 services/document-parser/.venv
uv pip install --python services/document-parser/.venv/bin/python \
  -r services/document-parser/requirements-dev.txt --torch-backend cpu

# Choose a random token of at least 24 characters; use the SAME value in both places.
export PARSER_TOKEN="$(openssl rand -hex 24)"
printf 'KNOWLEDGE_PARSER_TOKEN=%s\n' "$PARSER_TOKEN" > /tmp/bean-knowledge-local.env
chmod 600 /tmp/bean-knowledge-local.env
```

Start the parser in this shell (or export the token in its shell):

```bash
cd services/document-parser
LOCAL_EMBEDDINGS=true .venv/bin/python -m uvicorn app.main:app \
  --host 127.0.0.1 --port 8791 --no-access-log
```

In another terminal, from the repository root, initialize **isolated local** databases and start the API. The patient schema is needed because the existing authentication middleware initializes a profile; this does not touch the normal development or remote patient database.

```bash
pnpm --filter @kidney/api exec wrangler d1 migrations apply kidney-health --local \
  --config wrangler.knowledge-local.jsonc --persist-to /tmp/bean-knowledge-local-state
pnpm --filter @kidney/api exec wrangler d1 migrations apply bean-knowledge --local \
  --config wrangler.knowledge-local.jsonc --persist-to /tmp/bean-knowledge-local-state
pnpm knowledge:dev
```

The command explicitly loads `/tmp/bean-knowledge-local.env`, avoiding the main API's existing `.dev.vars`. Only loopback demo identity `demo` is allowed in the local config. Production uses existing Firebase/OIDC authentication and an explicit administrator UID allowlist. There is no ordinary-user or default-production admin role. Never deploy `wrangler.knowledge-local.jsonc`.

Download the single approved example (no scraper):

```bash
curl --fail --location \
  'https://www.niddk.nih.gov/-/media/Files/Health-Information/Health-Professionals/Kidney-Disease/ExplainingKidneyTestResults_EN.pdf' \
  --output /tmp/bean-knowledge-source.pdf

# In the CLI shell, export the same PARSER_TOKEN used above.
pnpm knowledge:ingest:legacy --file /tmp/bean-knowledge-source.pdf \
  --metadata docs/knowledge/niddk-example.metadata.json \
  --api http://127.0.0.1:8788
```

The example is NIDDK's NIH Publication 12-6220, revised February 2012. Its source/version is explicitly recorded. [NIDDK's reuse policy](https://www.niddk.nih.gov/copyright) allows most educational text to be reproduced with attribution, with exceptions for third-party material and logos. This proof extracts text; it does not republish graphics, imply endorsement, or establish that the historical leaflet is current guidance. Review licensing for every different document. PDFs and extracted medical content stay outside Git.

The CLI uploads the original, polls the local parser job, writes extraction under `/tmp/bean-knowledge-ingestion`, ingests it, and checks index visibility. It stops at `review_required`. Inspect the original and extraction, warnings, source metadata and chunks before explicitly publishing. Replace `VERSION_ID` below:

```bash
curl --fail 'http://127.0.0.1:8788/api/admin/knowledge/documents/VERSION_ID/chunks?limit=100'
curl --fail -X POST \
  'http://127.0.0.1:8788/api/admin/knowledge/documents/VERSION_ID/publish' \
  -H 'Content-Type: application/json' \
  -d '{"reviewedSourceAndExtraction":true,"notes":"Reviewed original, rights, pages, extraction and warnings for development only."}'
curl --fail -X POST 'http://127.0.0.1:8788/api/admin/knowledge/search' \
  -H 'Content-Type: application/json' \
  -d '{"query":"What does the glomerular filtration rate measure?","limit":3}'
```

Hosted requests also require `Authorization: Bearer <Firebase/OIDC token>`; set `BEAN_AUTH_TOKEN` for the ingestion CLI. No automatic publication occurs.

## Cloudflare configuration and provisioning (not executed)

Use a separate development index/bucket before a production rollout. These commands create resources and may incur charges; they are setup instructions, not actions performed by this implementation.

```bash
pnpm --filter @kidney/api exec wrangler login
pnpm --filter @kidney/api exec wrangler d1 create bean-knowledge
pnpm --filter @kidney/api exec wrangler r2 bucket create bean-medical-knowledge
pnpm --filter @kidney/api exec wrangler vectorize create bean-knowledge-bge-base-cls-v1 \
  --dimensions=768 --metric=cosine
```

Copy the generated knowledge D1 ID into `apps/api/wrangler.knowledge.jsonc`; keep the existing patient DB ID/bindings synchronized with the base config. IDs in the template are placeholders, not deployable resource IDs. Keep knowledge R2 private: do not enable public R2 URLs or a public domain. Set `FIREBASE_PROJECT_ID` (or the existing OIDC settings), `KNOWLEDGE_ADMIN_UIDS` and `DEMO_MODE=false`. Set existing application secrets through the established deployment process. Do not set `KNOWLEDGE_LOCAL_MODE` in a hosted deployment.

```bash
pnpm --filter @kidney/api exec wrangler d1 migrations apply bean-knowledge --remote \
  --config wrangler.knowledge.jsonc
pnpm --filter @kidney/api exec wrangler deploy --config wrangler.knowledge.jsonc --dry-run
# After separate infrastructure/deployment approval:
pnpm --filter @kidney/api exec wrangler deploy --config wrangler.knowledge.jsonc
```

No Cloudflare resources were provisioned and no hosted deployment was performed. Real Workers AI inference and Vectorize interoperability require account-backed verification; the adapter and dry-run build have been checked, and actual local BGE semantic retrieval has been tested.

## Models, chunking and costs

Verified against Cloudflare documentation during implementation:

- [BGE base](https://developers.cloudflare.com/workers-ai/models/bge-base-en-v1.5/): `@cf/baai/bge-base-en-v1.5`, 768 dimensions, maximum **512 input tokens**, up to 100 texts per request. The much larger advertised aggregate context is not a per-passage limit. Explicit `cls` pooling and L2 normalization are part of index identity. The current listed price is $0.0666 per million input tokens, before account allowances.
- [Workers local development](https://developers.cloudflare.com/workers/local-development/): Workers AI and Vectorize have no local simulation; remote bindings invoke actual services. Local mode uses the real CPU `BAAI/bge-base-en-v1.5` at pinned revision `a5beb1e3e68b9ab74eb54cfd186867f64f240e1a` and a bounded exact cosine D1 development index. Its model identity is deliberately separate from the Cloudflare identity. Never mix the two.
- [Vectorize limits](https://developers.cloudflare.com/vectorize/platform/limits/): IDs up to 64 bytes; at most 100 query matches without values/metadata. SHA-256 vector IDs fit exactly. Mutations are asynchronous: ingestion ends at `indexing`; `/verify` checks every expected child ID before enabling review.
- [Vectorize pricing](https://developers.cloudflare.com/vectorize/platform/pricing/) depends on stored/queried dimensions. D1 reads/writes and R2 operations/storage also accrue usage; this change provisions none. A million embedded tokens at the listed model rate is about $0.067 for inference alone, excluding retries and other resources.
- [Containers pricing](https://developers.cloudflare.com/containers/platform/pricing/): requires Workers Paid, starting at $5/month, with CPU/memory/disk usage charges above included allowances. [Instance limits](https://developers.cloudflare.com/containers/platform/limits/) list 4 GiB memory for `standard-1`; size using real benchmarks, not page count alone.
- [Workflows pricing](https://developers.cloudflare.com/workflows/reference/pricing/) includes requests, CPU, steps and stored state. Workflows execution is intentionally Phase 2.
- [D1 SQL](https://developers.cloudflare.com/d1/sql-api/sql-statements/) supports FTS5. Keyword/hybrid retrieval and its index migration are deferred to Phase 3.

The vendored BGE WordPiece tokenizer prevents runtime tokenizer downloads and checks exact token counts including special tokens. Canonical text is never LLM-rewritten; retrieval text only collapses whitespace. Parents target 2,000 tokens; children cap at 480 including headings, below BGE's 512 limit. Overlap targets 70 tokens using whole blocks, so short sections/blocks may produce smaller chunks or less overlap. Oversized atomic blocks/tables fail for editorial segmentation instead of losing qualifiers through truncation. No dates, printed page labels, recommendation IDs or evidence grades are inferred.

Docling is chosen for structure, tables, reading order and OCR. MarkItDown is lighter for simple format conversion but does not supply the same layout/page fidelity needed here. PyMuPDF is fast for native PDF text/rendering, but adds AGPL/commercial licensing considerations and still needs a layout/OCR strategy. Neither is silently used as a fallback. Docling's default automatic OCR selection failed with the installed dependency combination; explicit RapidOCR ONNX passed the real PDF test.

Measured on the 3-page, 50-block NIDDK example with downloaded models: 19.53 seconds elapsed, 1,804,016 KiB peak resident memory (~1.72 GiB). This is a small-document CPU benchmark, not a textbook capacity claim. Python/Docling/ONNX transitive dependencies and model weights require substantially more installation disk than the service code itself.

## API, safeguards and operational limitations

Available under `/api/admin/knowledge`: register/list/get document versions; list chunks with `limit`/`offset`; `POST documents/:id/ingest`, `/verify`, `/retry`, `/publish`, `/retire`; and `POST search`. Invalid input uses existing structured errors. Existing per-user rate limiting is 60 requests/minute per isolate; distributed admin quotas are future work.

The parser exposes public `/health`, authenticated `POST /extract`, `GET /jobs/:jobId`, `GET /jobs/:jobId/artifact`, and optional authenticated `/embed`. It accepts PDF bytes only, never arbitrary source URLs. Extraction is a child process with a 300-second timeout, a 10 MiB upload cap, at most 20 pages, one active job and page batches of at most five. Checkpoints are keyed by checksum/parser settings and merged in source order. Artifact retrieval is bounded for this proof; large documents need R2 pointers in Phase 2. Local parser status and original files are sensitive administrative artifacts: delete the configured temporary directory when finished.

Ingestion supports at most 200 total chunks. It claims a version atomically, persists deterministic chunks, retries transient embedding failures, and upserts vectors idempotently. Failed indexing can retry by submitting the identical artifact. Changed extraction or model identity requires a new version. After a Worker interruption, an administrator can call `POST documents/:id/retry` once the `embedding` attempt is at least five minutes old, then resubmit the identical extraction. Each attempt has a token, so a stale attempt cannot overwrite the retry’s version status. Automatic recovery, per-stage durable checkpoints and heartbeats remain Phase 2 work. A local parser process death can leave `extracting` status stuck; restart with a fresh parser data directory after confirming no old process is running.

Search overfetches up to 100 vector candidates and checks each against active D1 publication/model status. Thus partial, retired or foreign-model chunks cannot be returned; many stale candidates can reduce recall until Phase 3 filtering/cleanup. Old vectors are retained for soft retirement, and continue to occupy index storage. Local exact search is limited to 1,000 vectors. Semantic scores are rankings, not calibrated clinical confidence, and there is no proven abstention threshold yet.

Returned source content is explicitly `untrusted_source_data`. It is never fed into Bean's agent in Phase 1. Citation validation checks retrieved membership/metadata and active status on retrieval, **not clinical claim support**. Search returns `claimSupportValidated:false`. Tests preserve an injected instruction as inert data; indirect-injection resistance of a future agent integration still needs Phase 5 safety evaluation. No answer generation, dosing recommendations or new autonomous medical actions are added.

## Verification

```bash
pnpm test:knowledge
pnpm typecheck
pnpm lint
pnpm test
cd services/document-parser
.venv/bin/python -m pytest tests -q

# Optional real extraction + page-range/checkpoint test after downloading the approved PDF:
KNOWLEDGE_PROOF_PDF=/tmp/bean-knowledge-source.pdf .venv/bin/python -m pytest tests -q
```

For the actual semantic proof, first extract and run the local service as above, then from the root:

```bash
cd services/document-parser
.venv/bin/python -m app.extract /tmp/bean-knowledge-source.pdf /tmp/bean-knowledge-proof/extraction
cd ../..
BEAN_KNOWLEDGE_PROOF=1 PARSER_TOKEN="$PARSER_TOKEN" \
  pnpm exec vitest run tests/knowledge/integration.test.ts
```

This proof uses real Docling output, real BGE embeddings, isolated Miniflare D1/R2, and the production knowledge service with its local adapter. Both questions (GFR and urine albumin) retrieved a matching source passage at rank 1, with valid pages. These are developer-reviewed development checks, not clinician-reviewed Recall@K/claim-safety benchmarks. Synthetic unit tests use clearly marked fake vectors solely for state and failure-path testing. Live cloud inference/index tests are still needed after provisioning.

## Phase 2 readiness

The source/version schema, deterministic IDs, R2 keys, manifests, typed extraction envelope and embedding/vector interfaces provide the foundation. Next: implement Workflows stage checkpoints, retry classifications and fenced recovery; add the actual Container binding/deployment; stream large artifacts through R2; prefetch model weights into the image; enforce aggregate worker/container concurrency; benchmark realistic textbooks; verify real Workers AI/Vectorize parity and observability. The Dockerfile prepares the Python process only; it does not deploy a Cloudflare Container. Full admin UI, hybrid/reranked retrieval, clinician-reviewed evaluation and Bean agent integration remain in later phases.

## Changed file groups and recorded verification

- `apps/api/src/db/knowledge-schema.ts`, `apps/api/knowledge-migrations/`, `apps/api/knowledge.drizzle.config.ts`: isolated Drizzle schema and migrations.
- `apps/api/src/routes/knowledge.ts`, `apps/api/src/services/knowledge/`, `apps/api/src/index.ts`: protected API, ingestion, recovery, publication and retrieval.
- `apps/api/wrangler.knowledge*.jsonc`: optional cloud/local binding configurations with distinct database placeholders.
- `packages/knowledge/`: typed contracts, hierarchical chunking, vendored tokenizer/license notice, embedding contract and citation checks.
- `services/document-parser/`: FastAPI/Docling service, ONNX OCR, bounded subprocess execution, page checkpoints, Dockerfile, dependencies and tests.
- `scripts/ingest-document.ts`, root package scripts, `.env.example`, `.gitignore`, README and this directory: CLI, setup and development documentation.
- `tests/knowledge/`: unit, state-machine, authorization, failure/recovery, version replacement and optional real-model tests.

Recorded results: the full regression run passed 319 tests (42 optional/live tests skipped). After the additional recovery/version tests, all 12 regular knowledge tests passed; the separate real-model run also passed its retrieval proof. All six Python tests passed with real PDF extraction, scanned OCR and checkpoint reuse enabled. Typecheck, lint, diff checks and the final Wrangler dry-run passed. The documented CLI was also run against the actual loopback Worker: 15 child vectors verified, review required, followed by explicit developer approval only in the isolated temporary database. Both questions returned a page-1 citation first through the HTTP search API. No real Cloudflare index or production database was used.

## Phase 3 retrieval

See [engineering acceptance, API configuration, local FTS maintenance, benchmark results and rollback](phase-3.md). New local ingestion uses the frozen provisional Hierarchical v3 recipe; existing production artifacts remain unchanged. Medical evaluation and independent clinical validation remain incomplete.

## Reduced Phase 4 Knowledge Studio

See [minimal scope, local setup, acceptance and deferred features](phase-4.md).
The original full Phase 4 scope is not complete. Ingestion and evaluation remain
CLI workflows; the /knowledge UI manages metadata, publication, audits and inspection.

[Phase 5 original integration plan](phase-5-plan.md) and [local engineering implementation](phase-5.md) follow reduced Phase 4 acceptance. The implementation is disabled by default and is not clinically validated.
