# Bean · Kidney Health Agent

A mobile-first kidney health tracking prototype. React, Vite, Tailwind, Lucide and Recharts on the frontend; a Hono Worker with D1, Drizzle, Zod, private R2 storage, durable document jobs and the Vercel AI SDK with Gemini.

## Local setup

Use Node 24 and pnpm 11 for the tested setup. The locked workspace requires Node 22.19+ and a pnpm release supporting `allowBuilds` (10.26+). See the [release review](docs/production-readiness.md) for measurements, test coverage and deployment constraints.

```bash
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm db:seed # optional, synthetic Alex account only
cp .env.example apps/api/.dev.vars
# Add GOOGLE_GENERATIVE_AI_API_KEY to apps/api/.dev.vars to enable Gemini.
pnpm dev
```

Open http://127.0.0.1:5173. Vite forwards `/api` to Wrangler on port 8787. Without a Gemini key, tracking works and chat reports its configuration requirement. No simulated model answers are generated. The demo badge denotes synthetic development use; do not enter real patient data into the demo.

For the Phase 5 medical assistant, start the frontend and knowledge-enabled API together:

```bash
pnpm dev:medical
```

Open http://127.0.0.1:5173. Stop an existing `pnpm dev` process first because both
commands use API port 8787. This command reads `apps/api/.dev.vars`, applies pending
local patient and knowledge migrations, and starts the frontend, API and existing
Python parser/embedding service. It requires the existing parser `.venv` and cached
models; nothing is downloaded automatically. If absent, a parser credential is
created in `.dev.vars` and shared with the parser without printing its value.
The parser binds only to loopback and runs extraction in offline mode. Run one parser process per data directory so interrupted jobs can resume safely.

The command reuses `/tmp/bean-knowledge-local-state`, separate from ordinary
`pnpm dev` storage, so patient records may differ. It does not copy records, deploy,
synchronize or publish documents. Configure administrator and pilot UID allowlists
as described in [Phase 5 setup](docs/knowledge/phase-5.md).

In `/knowledge`: register a PDF under **Documents**, select it, click **Process
locally**, review the **Chunks** against the original, then add review notes and
explicitly publish. Use **Retrieval → Run retrieval** to test published passages.
This UI processing path supports 10 MiB, 30 pages and 200 chunks; larger documents
continue to use the durable CLI. Processing never publishes automatically.

## Architecture and request lifecycle

- `packages/shared/src`: strict request schemas, marker names, account-local calendar dates and deterministic totals.
- `apps/api/src/db/schema.ts`: health, conversation and report tables, cascading foreign keys, owner/date indexes, owner/idempotency uniqueness.
- `apps/api/src/repositories/health.ts`: D1 access with the server-derived user ID closed over by every query. A caller cannot supply ownership fields.
- `apps/api/src/services/health.ts`: validates writes and calculates factual summaries. REST and AI tools reuse this boundary.
- `apps/api/src/agent`: model factory, safety prompt and typed tools. Switching providers only requires replacing the factory with an SDK-compatible language model.
- `apps/api/src/index.ts`: registers the API middleware, routes, and document queue handler. Authentication, request limits, and throttling live under `apps/api/src/middleware`.
- `apps/web/src/main.tsx` mounts the app, and `App.tsx` handles navigation and shared screen state. UI and request code live under `apps/web/src/features` by feature.
- `apps/api/src/services/knowledge` owns shared reference registration, ingestion, and retrieval. `scripts/knowledge` handles local ingestion, with file I/O and Python subprocess control in separate modules.

A fluid entry travels from the form through a strict Zod schema, service, owner-scoped repository and Drizzle into D1. UTC ISO timestamps are persisted. Daily aggregation uses the user's IANA time zone, not the Worker's clock zone. Unknown urine volumes stay null. No universal fluid target or computed health score is introduced.

A chat request requires explicit Gemini consent. The Worker loads only the owned conversation, persists the user's message, and streams the model response. Tools inherit the authenticated service; they never accept user IDs. Read tools return database facts. Write tools validate exact values and preserve units. A five-step limit bounds tool execution. The final response is persisted after generation. The model is instructed to clarify incomplete measurements and cannot edit or delete records.

Manual creates require an `Idempotency-Key`. Use a fresh UUID for each action and reuse it for retries. The prefixes `agent:` and `report-import:` are reserved for internal writes. Chat request UUIDs prevent resubmission of a previously accepted turn, and write tools key a measurement to the turn and validated payload. A failed/partial chat turn is retained for inspection; retries can return 409 to avoid uncertain repeated writes. Deletion in the UI requires confirmation.

## API

`GET/PATCH/DELETE /api/profile`; `GET/POST /api/{fluids,urine,blood-pressure,labs,logs}`; `PATCH/DELETE /api/{category}/:id`; `GET /api/summary/{daily,weekly}`; `POST /api/chat`; `GET /api/conversations`; `GET/DELETE /api/conversations/:id`.

Creates and updates use `measuredAt` (ISO timestamp with offset). For fluids: `amountMl`, `fluidType`. Urine: nullable `volumeMl`, `notes`. Blood pressure: `systolic`, `diastolic`. Labs: `marker`, `value`, `unit`, `notes`. Health logs use `description`, optional `intensity` (1–10), `location`, `duration`, and `notes`. These are self-reported notes, not diagnoses; chat saves them only after an explicit logging request. The shared schemas are the canonical payload definitions. History endpoints return paginated owned records with server-side timestamp filters; the prototype UI loads pages and filters dates and periods locally. Charts never combine different lab units.

Chat payload: `{ text, conversationId, requestId, consent: true }`. Response: AI SDK 5 UI message SSE, including structured tool results. Persisted history is retrieved by conversation ID.

## Verification

```bash
pnpm verify # format, lint, both TS projects, Vitest, OCR, web build, Worker dry run
pnpm audit
# With a locally installed Chromium and disposable databases
CHROME_PATH=/usr/bin/chromium pnpm test:browser:reports
CHROME_PATH=/usr/bin/chromium pnpm test:studio:browser
# With pnpm dev running on synthetic data
node tests/smoke.mjs
CHROME_PATH=/usr/bin/google-chrome node tests/browser.mjs
```

The unit suite checks validation, ownership-field rejection, time-zone boundaries, unknown volumes and service/tool wiring. API smoke checks exercise actual local D1 CRUD and retry deduplication. Browser checks verify screen navigation, logging dialog, 320px overflow and the 960px desktop content width. Set `CHROME_PATH` to an installed Chrome-compatible executable. The browser test writes its screenshot to `/tmp/bean-home.png`.

## Deployment and remaining production work

1. Create a D1 database using `pnpm --filter @kidney/api exec wrangler d1 create kidney-health`. Put its actual ID in `apps/api/wrangler.jsonc`.
2. Set `DEMO_MODE` to `false`. Configure `AUTH_ISSUER`, `AUTH_AUDIENCE`, and `AUTH_JWKS_URL` for a trusted OIDC issuer. The API verifies the JWT signature, issuer, audience, expiry and subject. Supply a nonempty `sub` of at most 200 characters and an `exp` claim. Use HTTPS for the key endpoint outside loopback. Demo access requires a loopback host, no configured identity provider and no bearer header. The Worker rejects cross-site demo requests. Firebase Google sign-in is implemented; use FIREBASE_PROJECT_ID and the Firebase setup below instead of these generic OIDC options when using Firebase.
3. Set the Gemini key with `pnpm --filter @kidney/api exec wrangler secret put GOOGLE_GENERATIVE_AI_API_KEY`. Never ship it to the browser.
4. Provision the private R2 bucket, document queue and dead-letter queue named in the Wrangler configuration. Coordinate migration `0011_document_ownership` with the Worker upgrade. Pause legacy uploads during the backfill so no report misses its document row. Apply migrations with `pnpm --filter @kidney/api exec wrangler d1 migrations apply kidney-health --remote`, then deploy with `pnpm --filter @kidney/api deploy`.
5. Host `apps/web/dist` behind the same origin, routing `/api/*` to the Worker. Serve `index.html` for app routes such as `/records`, `/ask-bean`, and `/profile` so direct links and reloads work. Local Vite proxying does not configure production routing. No extra hosting service is provisioned by this repository.

Known prototype limits: rate limiting is per Worker isolate and must be replaced with a platform-level rule before public use. Record APIs support bounded pagination and server-side date-range filtering. Chat streams structured tool results into native health cards and charts. There is no dedicated ambiguous-write approval protocol beyond conversational clarification. Conversation history can be selected in the companion and survives refresh. Model history stores SDK UI message parts with intermediate tool inputs/results and explicit completion status. Phase 3 includes both deterministic mock-model tests and a separately executed live Gemini evaluation using synthetic data. End-to-end multi-user OIDC testing and independent privacy/security review remain necessary before handling real health information.

No medical or regulatory compliance is claimed. This prototype tracks records; it does not diagnose disease or replace clinical care. The optional local Phase 5 pilot adds reference retrieval and source citations behind explicit feature and UID gates; it does not provide medication advice or establish clinical readiness. V1.1 adds private R2 document storage, and document extraction runs through durable Cloudflare Queue jobs.

Implementation references: [Hono D1/Drizzle guide](https://hono.dev/examples/drizzle), [AI SDK tool calling](https://ai-sdk.dev/docs/ai-sdk-core/tools-and-tool-calling). The lockfile pins the installed compatible AI SDK 5 / Google provider 2 APIs; newer major versions may change stream and tool interfaces.

## Pre-commit linting

Husky runs `pnpm format:check` and `pnpm lint` before each commit and blocks the commit if either check fails. Run `pnpm format` to format files with Prettier (90-column target). Run `pnpm lint:fix` to apply available automatic fixes. `pnpm install` runs the `prepare` script to register the hooks in a normal Git checkout.

## Firebase configuration

1. In [Firebase Console](https://console.firebase.google.com/), create a project (or choose an existing one). No Firestore database is needed: health records stay in D1.
2. Open **Build → Authentication → Get started → Sign-in method**. Enable **Google**, select the project support email, and save. Bean uses Google OAuth only.
3. In **Project settings → General → Your apps**, register a **Web app**. Copy `apiKey`, `authDomain`, and `projectId` from its Firebase configuration.
4. Copy `apps/web/.env.example` to `apps/web/.env.local` and fill in:

```dotenv
VITE_FIREBASE_API_KEY=your-public-web-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
```

5. In `apps/api/.dev.vars`, set:

```dotenv
FIREBASE_PROJECT_ID=your-project-id
DEMO_MODE=false
```

6. In **Authentication → Settings → Authorized domains**, add `127.0.0.1` and `localhost` for development and your actual hostname for deployment. New projects may not include localhost automatically. Configure your password policy and email templates in Authentication as desired.
7. Restart `pnpm dev`, open http://127.0.0.1:5173, and choose **Continue with Google**. You can then sign out in Profile and sign in again. Firebase Console’s Authentication Users tab lists registered users.

For production, set `FIREBASE_PROJECT_ID` in the Worker's vars and `DEMO_MODE=false`; set the three `VITE_FIREBASE_*` values in the frontend build environment before `pnpm build`. The web configuration is public; never paste Firebase Admin/service-account keys into it. No Firebase Admin SDK or service-account secret is required for this Worker integration.

Firebase keeps local sessions across browser restarts when storage is available and falls back to memory when it is blocked. Sign out before leaving a shared browser. It fetches a fresh valid ID token through the SDK for REST requests and chat. The Worker verifies that token with Google's published rotating keys using `jose`, with RS256, project-specific issuer and audience, required timestamp claims and a nonempty UID. Firebase configuration takes precedence over demo mode; missing or invalid tokens return 401. D1 queries continue to scope all health data to the verified UID. Conversation storage is namespaced per account and the React application unmounts on sign-out, clearing in-memory health data. Demo records are never automatically transferred into a real account.

Without web configuration, the screen explains setup and offers an explicit synthetic demo only in development. Firebase and the Worker must use the same project. Live Google sign-in requires your configured Firebase project and has not been verified against a real project in this workspace. Token revocation/disabled-account checks are not performed by offline JWT verification; issued tokens may remain valid until expiry. “Delete all my data” removes D1 records and original R2 reports, not the Firebase Authentication account; account deletion can be managed in Firebase Console.

References: [Firebase password authentication](https://firebase.google.com/docs/auth/web/password-auth), [Firebase ID token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens).

## Google OAuth (Continue with Google)

Bean supports Google sign-in through Firebase's `GoogleAuthProvider` and `signInWithPopup`. The button opens Google's account chooser; Firebase returns the same kind of ID token already verified by the Worker. No Gmail inbox scopes or additional server secrets are requested. Google sign-in creates an account automatically on first use.

1. In Firebase Console, open **Authentication → Sign-in method → Google**.
2. Enable Google, choose a **project support email**, and save.
3. Add `127.0.0.1`, `localhost` and your production hostname under **Authentication → Settings → Authorized domains**.
4. Use the same Firebase web configuration and API `FIREBASE_PROJECT_ID` described above, then restart `pnpm dev`.
5. Click **Continue with Google**. Allow the sign-in popup if your browser blocks it.

No separate Google OAuth client configuration is normally required for Firebase's default Google provider. If Firebase reports an existing account with a different provider, sign in using that provider; Bean does not silently merge accounts or health records. Live Google authorization still requires a configured Firebase project and has not been exercised here.

Reference: [Firebase Google sign-in](https://firebase.google.com/docs/auth/web/google-signin).

Email/password login, registration, and password reset forms have been removed from Bean. To disable password authentication at the Firebase project level as well, turn off **Email/Password** under **Authentication → Sign-in method** in Firebase Console.

## Phase 2 health backend

See [Phase 2 audit, API contract, examples and request lifecycle](docs/phase-2.md). Health endpoints now return `{data}` envelopes and paginated lists with `{meta}`; the frontend handles these responses. Lab units are validated against the shared marker/unit map, updates are partial, and missing or foreign-owned records return 404. Weekly summaries use seven local calendar dates. `pnpm test` includes a disposable real-D1 integration suite through Miniflare.

## Phase 3 conversational agent

See [Phase 3 audit, architecture, evaluation results and limitations](docs/phase-3.md).
The companion now uses AI SDK 5 UI streaming, native tool result cards, persisted
conversations, stop/retry controls, stable write identifiers and scoped service tools.
Run `pnpm db:migrate` after pulling the Phase 3 message/request migration.

```bash
pnpm test                 # Deterministic tests; no model key or live data required
pnpm eval:agent           # Opt-in: sends ONLY disposable synthetic fixtures to Gemini
```

The live suite uses the server key from `apps/api/.dev.vars` or environment variables,
never your existing health records. It waits between model cases to respect provider
quotas; `BEAN_LIVE_EVAL_DELAY_MS` controls pacing. API credentials stay server-side.
Health tracking continues to work without Gemini.

Document processing sends the original PDF or image from private R2 directly to the
configured multimodal Gemini model. The model receives the file and capabilities for
tables, layout, images and handwriting, while the server validates every response with
strict schemas and preserves review-before-import controls. OCR text is not the primary
input path. `apps/ocr` remains an optional local PDF/image inspection utility but is not
called by the API document pipeline.
For missing laboratory units or specimens, the model may provide separate, optional
review suggestions. They are not treated as report facts; only the user's explicit
correction can apply one, and supported-unit/specimen checks still run before import.

Add `GOOGLE_GENERATIVE_AI_API_KEY` to `apps/api/.dev.vars`. `GEMINI_MODEL` and
`GEMINI_REPORT_MODEL` default to `gemini-3.5-flash-lite` hosted by Google. For
production, set `AI_GATEWAY_URL` to the Cloudflare AI Gateway Google AI Studio base URL
and optionally set `AI_GATEWAY_TOKEN` as a Worker secret; requests then use the
`cf-aig-authorization` header. Never expose provider keys to the browser.

When the `DOCUMENT_JOBS` Queue binding is configured (the checked-in `wrangler.jsonc`
does this), extraction and classification return `202` with a durable processing state.
Queue messages carry a job kind, owner and document identifiers, a fencing token and,
where needed, the previous report state. They exclude document bytes, passwords and
model output. Each invocation processes one job. The application defaults to three
attempts and supports up to five. The queue permits four redeliveries so infrastructure
failures can reach the dead-letter queue. The queue consumer runs the same
token-fenced storage, model, validation and save path as local synchronous mode, renews
leases, retries transient model failures with backoff, and leaves the document failed on
exhausted attempts. Encrypted PDFs with a supplied password stay synchronous so the
password is never queued. A dead-letter queue (`bean-document-jobs-dlq`) is configured
for undeliverable jobs. For local development without a queue binding, extraction stays
synchronous and tests remain deterministic.

Fluid chat logging uses a separate structured interpretation of the latest message,
so natural phrasing such as `water 250ml` or `put down half a litre of water` needs
no command verb. The server checks the original drink and volume evidence, converts
mL/litres, resolves time, and permits only those validated entries to be saved.
Missing quantities, unknown glass sizes and ambiguous times need clarification.
Questions, plans and other people's intake are excluded. Interpretation failures
disable fluid writes for that turn; they never fall back to guessed measurements.
This adds one bounded model request per non-social turn using the configured provider
and the existing overall timeout. Saves precede total queries and retain stable
request/source identifiers for duplicate protection. These changes apply to fluids;
the existing rules for other measurements and medication review remain in place.

Styling uses Tailwind utilities in the React components. `apps/web/src/style.css` contains only the Tailwind import; custom CSS rules and imperative textarea height styling have been removed. Browser test selectors use data attributes.

## V1.1 medical reports

Open **Records → Reports** to upload a synthetic PDF/JPEG/PNG, consent to Gemini extraction, review the original and corrections, and explicitly confirm selected measurements. Originals stay in private R2; extraction drafts stay separate from labs. Existing agent tools see only confirmed imports with report provenance.

Local R2 works through Wrangler after `pnpm db:migrate`. Remote setup still needs R2 enabled in the Cloudflare Dashboard, creation of `bean-medical-reports`, and an actual D1 ID. Real-patient uploads remain disabled by default. Do not overwrite existing `.dev.vars` when adding the optional report settings from `.env.example`.

See [V1.1 architecture, API, setup, failure recovery and evaluation results](docs/v1.1-report-processing.md). Regenerate synthetic fixtures with `pnpm fixtures:reports`; run the separate live evaluation with `pnpm eval:reports` (requires the server-side Gemini key). Live evaluation failures are documented separately from deterministic test results.

PDFs that permit extraction can now be imported with empty-password or supplied-password authentication. Passwords are never retained; extraction may ask again. See [PDF ingestion details and error codes](docs/pdf-ingestion.md).

Biomarkers are now dynamic: type custom names and original units in manual entry or report review. The nine common biomarkers remain suggestions with existing unit checks. [Dynamic biomarker behavior and validation](docs/dynamic-biomarkers.md).

Report extraction now inherits explicitly printed test/panel specimens and collection dates. Results without printed units can be confirmed without adding a unit. [Test-context and no-unit behavior](docs/report-test-context.md).

See [Medical knowledge engine — Phase 1](docs/knowledge/README.md) for isolated knowledge ingestion, local Docling/BGE setup, Cloudflare provisioning instructions and verification limits.

[Phase 2: local-first knowledge ingestion, offline search and optional free-tier sync](docs/knowledge/phase-2-local.md). Start with `pnpm knowledge:ingest --help`; no cloud account is needed for local ingestion.

## Phase 2.5 chunking experiments

The local experiment CLI now runs Docling extraction, pinned offline BGE embeddings, source-span judgment mapping, retrieval scoring and a PDF/chunk inspector. The production chunker remains unchanged. See the [Phase 2.5 audit, commands, measured software results and medical-corpus requirements](docs/knowledge/phase-2.5/README.md). An exploratory comparison on the user-supplied 22-page CC BY 3.0 chapter is documented with candidate judgments and manual-review requirements. Neither these results nor the software fixture results establish clinical accuracy.

[Reduced Phase 4: internal Knowledge Studio](docs/knowledge/phase-4.md) provides
private document metadata, lifecycle, audit, inspection and retrieval at /knowledge.
Local ingestion and evaluation retain their existing CLI handoffs. The runner,
advanced evaluation UI, overlap visualization and interactive budgets are deferred;
the original full Phase 4 scope is not complete.
