# Phase 4 — minimal internal Knowledge Studio

**Scope revised:** this is a minimal internal document management studio.
The original full Phase 4 scope is **not complete** and is not the acceptance
target. Clinical validation remains separate from engineering acceptance.

## Included

- Existing authenticated /knowledge screen with backend administrator allowlist.
- Authorized PDF registration, source metadata, authors, attribution and license editing.
- Draft, verified review, explicit publication, retirement and archive controls.
- Immutable published versions, version history and publication review notes.
- Administrative audit intents and successful action records.
- Original PDF page alongside extracted chunks, tokens, page provenance and parent navigation.
- Existing retrieval API inspection, passages, source citations and evidence signals.
- CLI handoffs for local ingestion and evaluation, with no browser-started processing.

Published, retired, archived and processing versions cannot be edited. Source URL,
title and version identify a version; register a new version to change that identity.
Publication requires verified indexing, explicit source/extraction review and notes.
Archiving requires retirement and retains artifacts rather than deleting them.

UI labels map uploaded to draft, review_required to review, and ready to published.
An unprocessed document returned to draft retains the uploaded state so existing
CLI/API ingestion remains compatible.

## Explicitly deferred

- Local HTTP ingestion runner, browser job orchestration and runner configuration.
- Advanced evaluation dashboard, browser dataset editing and browser evaluation execution.
- Overlap visualization and advanced source-span diagnostics.
- Interactive budget management, budget snapshot forms and pre-sync controls.

The runner implementation, command and proxy routes have been removed. Advanced
dataset/evaluation routes and components have been removed. Dormant tables from the
earlier additive 0004 migration are retained for migration compatibility, not exposed
as accepted features; existing records are not dropped. The original CLI pipelines,
offline evaluation scripts and existing budget/synchronization protections remain.

## Later local upload processing addition

The subsequent request to upload and retrieve within the app adds a bounded
**Process locally** action under Documents. Start it with `pnpm dev:medical`, which
runs the existing local parser alongside the API/frontend. Extraction and indexing
stop for manual source review; publication is still explicit. This is the existing
small-document handoff (10 MiB / 30 pages / 200 chunks), not the deferred durable
browser ingestion runner. Larger-document CLI workflows below remain available.
See [the follow-up behavior and limits](phase-5.md#studio-upload-to-retrieval-follow-up).

## Local setup

Use the existing [local pipeline setup](phase-2-local.md), including cached models,
local Python environment and dedicated knowledge database/bucket. No additional
runner, service token or paid account is required for this studio.

Back up local state and apply dedicated knowledge migrations:

    pnpm --filter @kidney/api exec wrangler d1 migrations apply bean-knowledge --local --config wrangler.knowledge-local.jsonc --persist-to /tmp/bean-knowledge-local-state

Start the existing local API and frontend separately:

    pnpm knowledge:dev
    BEAN_API_ORIGIN=http://127.0.0.1:8788 pnpm --filter @kidney/web exec vite --host 127.0.0.1 --port 5173

Open http://127.0.0.1:5173/knowledge. Reuse Firebase sign-in and configure
KNOWLEDGE_ADMIN_UIDS with the authorized UID. The existing development-only
synthetic demo is for fixtures, not real-user authentication.

The backend rejects non-admin users, cross-site browser requests and disallowed
origins before administrative work. KNOWLEDGE_STUDIO_ORIGINS defaults to
http://127.0.0.1:5173,http://localhost:5173; configure exact loopback origins if using
another frontend port. Credentials remain server-side. Patient storage is separate.

## Local ingestion and evaluation handoff

Registration alone does not start processing or publication. For small documents,
use Process locally under Documents; for larger documents, run the durable CLI explicitly:

    pnpm knowledge:ingest ingest --offline --file /absolute/authorized.pdf --metadata /absolute/metadata.json --state /absolute/private-state
    pnpm knowledge:ingest status --state /absolute/private-state --job JOB_ID
    pnpm knowledge:ingest resume --state /absolute/private-state --job JOB_ID
    pnpm knowledge:ingest retry --state /absolute/private-state --job JOB_ID
    pnpm knowledge:ingest cancel --state /absolute/private-state --job JOB_ID

Hierarchical v3 remains the provisional development default. Existing checkpoints,
resource limits and offline model requirements are unchanged. Keep patient PDFs out
of the shared corpus; rights/no-patient-data declarations are not an automated detector.

Offline CLI artifacts and local Worker D1 are separate stores. To submit extraction
to the studio, use the existing bounded local HTTP ingestion handoff or the existing
explicit CLI workflow described in phase-2-local.md. The studio does not synchronize
documents. No remote transfer is necessary for the isolated acceptance test.

Evaluation remains the existing offline corpus/recipe workflow:

    pnpm knowledge:experiment --corpus /absolute/reviewed-corpus.json --output /absolute/new-development-run --stage development

Use the established frozen-recipe held-out process in [Phase 3](phase-3.md).
Do not tune on held-out questions. No evaluation command is automatically executed.

## Authorization and audit

The production API authentication boundary rejects missing and malformed Firebase
tokens. Knowledge routes additionally enforce the configured admin UID allowlist.
Tests cover ordinary-user read/write denial, publication/lifecycle denial, origin
denial and failure before storage access.

Audit intents record the actor, method, resource and timestamp, including failed
administrative attempts after authorization. Specific successful metadata,
publication, retirement and lifecycle records appear in document history.
Intent records are not success records. These are local engineering audit logs,
not tamper-resistant compliance evidence.

The original source, extracted content and review notes are available only through
admin routes. No patient table/bucket is used by new studio features.

## Reduced acceptance status

The reduced acceptance criteria pass. The full deterministic suite reports
355 passed and 44 live/opt-in skipped tests. The dedicated browser workflow passed
with synthetic fixtures and separately with the licensed medical excerpt and
genuine offline BGE. Source/PDF inspection was visually checked.

The local CLI produced 10 Hierarchical v3 chunks from one source page, with one
durable completed batch. The studio then inspected, explicitly reviewed, published
and retrieved the excerpt in disposable local D1/R2, before retirement and archive.
No synchronization command was used and no existing collection was reindexed.

Phase 5 is [planned only](phase-5-plan.md); assistant integration has not begun.

## Verification and limitations

The deterministic browser workflow covers registration, editable metadata, original
PDF/chunk inspection, explicit review, publication, retrieval, retirement, archive,
audit records and permission denial. It checks that deferred controls are absent
and the ingestion/evaluation CLI handoffs remain.

A separate opt-in medical run uses a one-page attributed development excerpt from
the already licensed IntechOpen chapter in the repository, offline Docling and
pinned BGE. Details and results are recorded in phase-4-acceptance.json.
This is a developer-reviewed engineering proof, not clinical validation or a
representative retrieval benchmark. It does not establish medical accuracy,
completeness, clinical safety or suitability for patient care.

PDF.js renders authenticated local bytes. Unsupported PDF features show a
download fallback. Legacy chunks do not acquire invented source offsets.
Chunk filtering/duplicate diagnostics are limited to the loaded page of 30 chunks;
automated warnings are not verified medical issues.

The existing two older Records browser scripts have known pre-existing navigation
expectation failures: reports-browser expects removed More records navigation;
medical-browser expects two tabs while the existing app has three. They were not
weakened or removed to satisfy reduced Phase 4 acceptance.

## Rollback

Disable the /knowledge entry and remove the minimal studio routes/components to
withdraw the UI. Preserve the existing ingestion/retrieval services and publication
gates. Keep additive metadata fields compatible with any saved metadata, or restore
the dedicated knowledge state from its pre-change backup before reverting contracts.

Additive audit and dormant prototype tables can remain unused; preserve their
records before any deliberate cleanup. No patient schema migration, document
reindexing, cloud resource or source-artifact rewrite is required for rollback.
