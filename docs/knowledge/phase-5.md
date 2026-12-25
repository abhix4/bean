# Phase 5 — local medical assistant engineering pilot

Implemented locally behind a default-off feature flag. No deployment, provisioning,
paid model evaluation, document synchronization, ingestion, publication or Phase 6
work was performed. This is software integration, **not clinical readiness**.

## Repository discrepancies and scope decisions

The Phase 5 plan proposed one educational retrieval tool and excluded personal
interpretation. The implementation request supersedes that narrow scope with
patient-specific read tools. Existing owner-scoped profile, laboratory, symptom,
medication and summary tools already existed; adapters reuse their services rather
than creating another agent, provider, patient store or authorization mechanism.
Gemini, existing consent, request leases, idempotent writes and conversation storage
remain in use. Report explanations use reviewed imported lab values, not raw PDFs,
unconfirmed extraction or imagined narrative records. Source dates remain unknown
when absent. Source publication is an engineering approval, not medical endorsement.

## Implementation slices

- **5.1:** strict schemas and server-derived identity; adapters named
  getPatientProfile, getMedicalReports, getBiomarkerHistory, getMedications,
  getSymptomHistory and getDailyMetrics. Existing tool names remain compatible.
  Every patient service is constructed with the authenticated user ID. No tool
  accepts a patient ID. Report filtering occurs within a bounded laboratory page;
  a page with no imported values does not establish absence across all pages.
- **5.2:** searchMedicalKnowledge calls Phase 3 hybrid retrieval directly through
  a read-only closure. One search, five passages, 3,000 BGE source-text tokens,
  lexical reranking, parent expansion, guideline prioritization and at least two
  independent sources. Other metadata filters remain server-owned through the
  existing retrieval service; no clinical freshness cutoff was invented.
  Search uses a small enumerated educational topic catalog, preventing private
  facts or model-generated queries from reaching shared retrieval or its logs.
  This sacrifices specificity and does not cover arbitrary drugs or conditions.
- **5.3:** one existing tool-calling agent; current-message question gating forces
  reference retrieval for recognized medical explanation questions and removes
  write tools from those steps. Relevant patient reads remain model-selected.
  A private per-turn evidence envelope collects selected records, their provenance,
  calculations, reference passages, missing information and unverified support /
  conflict signals. Existing structured tool results convey evidence to the model;
  the envelope does not duplicate full history into a second prompt. Report values
  retain report/extraction IDs, page, specimen, source type and measurement dates.
- **5.4:** inline [K1] references and expandable source snapshots retain immutable
  document/version/chunk IDs, page range, headings, optional publication metadata,
  content hashes and block spans. getSourceDetails only returns retrieved sources.
  Sources must be active, ready and have an approved review matching the extraction
  hash. All associated child, expanded-parent and alternate sources are checked
  before returning retrieval and again before releasing a cited answer.
  Invalid membership, retired sources and unsafe URLs fail closed. Historical
  source cards are explicitly snapshots; replay does not silently substitute a new
  edition or claim current availability. Citation membership is **not entailment**.
- **5.5:** urgent-input interception precedes generation. System instructions
  preserve uncertainty and qualifiers, prohibit diagnoses and prescription changes,
  require acknowledging conflicting sources and treating all retrieved text as
  untrusted. Deterministic output checks block some diagnostic / prescription
  phrases and reject unsupported citation identifiers. Pilot prose is buffered
  until checks finish, before the stream is split for client and persistence.
  Missing/insufficient retrieval yields an explicit bounded abstention. Recognized
  medical questions cannot bypass retrieval by returning uncited model prose.
- **5.6:** synthetic service, stream and route tests plus existing patient and
  knowledge regressions. Mock generation keeps testing free and reproducible.
  Clinical safety and semantic response quality require separate evaluation.

analyzeBiomarkerTrend computes first-to-last difference, percentage change and elapsed
days on one chronological page using deterministic code. It requires matching
marker, original unit, specimen, finite values and distinct timestamps. Zero
baseline gives unknown percentage change. It discloses pagination; no staging,
unit conversion, clinical direction or inference of causality is performed.

## Local operation and rollback

Start the frontend and knowledge-enabled API with one command from the repository root:

    pnpm dev:medical

Open http://127.0.0.1:5173. Stop any existing `pnpm dev` process first to free port 8787. The command loads `apps/api/.dev.vars` and reuses the knowledge development
state at `/tmp/bean-knowledge-local-state`; normal `pnpm dev` uses separate storage.
It applies pending local patient and knowledge schema migrations before startup.
It starts the existing local Python parser and embedding service as well as the
frontend/API, using cached models and offline extraction. If necessary, it creates
a parser credential in `.dev.vars` and passes it privately to the parser. It does
not copy records or publish sources. The parser `.venv` must already be installed.

Keep AGENT_MEDICAL_ENABLED=false normally. To exercise synthetic pilot accounts
locally, configure AGENT_MEDICAL_ENABLED=true and AGENT_MEDICAL_PILOT_UIDS with
comma-separated authenticated UIDs. Both gates must pass. Reuse the documented
local API/frontend and dedicated knowledge database/bucket setup. Reference
retrieval additionally requires KNOWLEDGE_LOCAL_MODE=true, existing local parser
credentials and previously reviewed/published sources. No new admin API is exposed
to patients. Missing bindings explicitly return unavailable evidence.

Live Gemini calls retain the existing provider's data handling and may incur usage;
none were made for this acceptance run. All model calls in tests are mocked.
The feature flag does not turn Gemini into local inference. Do not use actual
patient data for engineering evaluation. Existing chat consent is retained; a
separate expanded patient-context consent policy remains a pilot release decision.

Rollback: set AGENT_MEDICAL_ENABLED=false and clear AGENT_MEDICAL_PILOT_UIDS, then
restart the local API. New tools and output buffering disappear for subsequent
turns; existing tools and stored conversations remain. Stop any active pilot turn
using existing cancellation first. No schema migration or corpus rewrite is needed.
Already saved pilot source snapshots remain readable historical data. To remove
code, revert the Phase 5 changes; optional citation span fields are additive.

## Budgets and privacy

Existing turn timeout, history character allowance, five ordinary model steps and
tool-call limit remain. Pilot tool waits are capped at ten seconds, retrieval wait
at eight seconds; local embedding fetches also have an eight-second abort timeout
and inherit request cancellation. In-flight D1 operations cannot be forcibly
cancelled; lease/activity checks prevent late results being presented as current.
Existing idempotency still applies if a timed-out write later completes.
Generation is capped at 1,800 output tokens. Source-text BGE tokens are not Gemini
tokens; metadata, tools and private tool outputs add bounded overhead. Per-read
limits and the call cap bound that overhead, but there is no exact aggregate Gemini
input-token preflight. Usage telemetry includes aggregate token counts; retrieval
telemetry contains duration/count only. Never log private content or identity.

## Limitations and release gates

The pilot has conservative lexical intent and safety checks, not validated medical
classifiers. Negation, indirect medication language, unrecognized emergencies,
multilingual questions and arbitrary prompt injection are not comprehensively
solved. Instructions alone cannot prove source-injection resistance. No clinical
claim entailment or automatic conflict adjudication is implemented: outputs flag
claim support as unverified and conflict assessment as not assessed. Qualifier
preservation and accurate medical personalization still require independent review.
The source catalog and sufficient-evidence threshold are provisional engineering
choices, not clinically calibrated rules. A single authorized source is deliberately
insufficient under the two-source pilot policy. No public or clinical pilot is
approved by these tests. Manual browser accessibility/usability review and live
synthetic Gemini evaluation remain outstanding; no clinical readiness is claimed.

## Reproducible verification

    pnpm typecheck
    pnpm lint
    pnpm build
    pnpm exec vitest run

For optional existing-artifact exploration, with cached BGE weights and the existing
Phase 2.5 development artifacts (no downloads):

    node --experimental-strip-types scripts/knowledge/phase5-explore.ts

This reads existing authorized IntechOpen development chunks and uses in-memory
FTS + exact cosine candidates with Phase 3 RRF. It writes only the Phase 5 result
summary. It is not the published Worker path, a new corpus benchmark, held-out
judgment, clinical evaluation or automatic publication. See phase-5-exploration.json
for identifiers and page/block provenance; no source prose is copied to that file.

Recorded local verification: the full regression run passed **380 tests**, with
**44 optional tests skipped**. Following the final UTC-offset calculation and
empty-answer checks, all **27 focused pilot tests** passed (59 unrelated cases
excluded by the focused name filter). Typecheck, repository lint, web build,
changed-file formatting and diff whitespace checks passed. The build emitted
non-fatal dependency annotation and bundle-size warnings. Offline exploration
completed four queries over 64 existing development child chunks using cached
BGE; no downloads, generation calls or source publication occurred.

## Studio upload-to-retrieval follow-up

The later request to upload and retrieve directly in the app adds a bounded local
handoff to the existing parser. Under Documents, select the registered draft and
click **Process locally**. The browser polls extraction status, submits the exact
stored artifact for existing hash-validated ingestion, then verifies index visibility.
It stops at review_required. Inspect Chunks, add review notes and confirm review
before clicking Publish reviewed version. Search it under Retrieval. One published
source can return passages in Studio; the assistant's separate two-source sufficiency
policy can still abstain. Processing does not change that medical policy.

The admin-only process/status/finish routes are local-mode-only, accept no arbitrary
file path, parser URL or artifact job ID, and derive the parser job from the registered
source hash. Parser requests reject redirects and use loopback HTTP with server-held
credentials. Existing origin, audit, immutable-version, extraction hash, embedding
identity, review and publication checks remain. Refreshing the page does not cancel
a parser job; select the source and use Resume processing. Stop waiting stops the
browser wait and explicitly does not claim to cancel extraction. Source text remains
untrusted reference data.

This reuses the existing small-document HTTP extraction path: 10 MiB PDFs, 30 pages,
200 chunks, a 300-second extraction subprocess timeout and a bounded browser polling
window. Larger sources still need the durable CLI; no automatic synchronization or
publication was introduced. Offline extraction and local embeddings require cached
models; missing caches fail rather than triggering downloads. No new paid provider
or remote resource was added. `pnpm dev:medical` starts the parser on loopback and
shuts down its child processes with the frontend/API on Ctrl+C. Do not run a second
parser on the same port.

Validation for this follow-up: synthetic upload → extraction handoff → indexing →
review → publish → retrieval passed in an actual desktop browser. API regressions
cover origin/admin denial, busy parser, checksum mismatch, draft exclusion and
idempotent finishing. These are software checks, not clinical validation.
