# Bean release review

The review compares this branch with `f6401e6`. This change keeps React/Vite, the Hono Worker, Drizzle/D1, private R2 storage, Cloudflare Queues, the AI SDK and the local parser. It targets paths where a slow, duplicated or interrupted operation could show stale data or change a patient's record.

## Findings and changes

- **Web.** The signed-out entry point loaded charts and most application code. Feature screens, chart code and dialogs now load on demand. `apps/web/src/api.ts` handles bearer headers, errors and pagination. Requests and object URLs have a cleanup path when the user navigates away. The app recovers from blocked storage and startup failures. Document consent resets between files. The Records screens expose report and medication controls through the existing navigation.
- **Patient records.** `apps/api/src/repositories` and `services/health.ts` now scope joins by owner, return public profile and record fields, guard concurrent edits and rank the latest labs in SQL by marker and unit. Shared calendar helpers reuse bounded time-zone formatters. Weekly summaries group local dates once and preserve unknown urine volumes. Prescription pages fetch their items together. Medication changes invalidate old dose times until the schedule is verified again.
- **Conversations.** The repository checks ownership and the active request lease when it saves or interrupts a turn. A late callback from a prior attempt cannot cancel its replacement. History reads use one extra row to detect another page. Model output still requires explicit user review where the workflow calls for it.
- **Medical files.** Shared upload and extraction helpers validate form fields, size, file identity, access policy and cancellation. Each processing claim checks the snapshot it read. Review pages parse each run once. The health repository commits a selection of labs and its extraction links in one D1 batch, including rollback on a failed link. Retries preserve confirmed links and user deletions. The queue retries transient failures and allows unexpected persistence failures to reach the dead-letter queue.
- **Knowledge.** Retrieval batches candidate, parent and citation lookups with publication and embedding-model checks. Ingestion, sync and publication validate state transitions, checksums, counts and manifest identity. The CLI scopes its local index keys to each job and repairs missing rows from verified checkpoints on resume. Citation IDs remain stable. The Python parser limits input, handles interrupted jobs and withholds raw failures. The optional Node OCR service transfers the input buffer to its worker and rejects the development token on non-loopback hosts.
- **Security.** Configuring identity disables demo fallback. Generic OIDC requires expiry and subject claims. The API rejects cross-site demo access, bounds request bodies and rate-limit state, sets private no-store responses and omits raw exceptions and stacks from failure logs. Service clients enforce secure endpoints or loopback exceptions and block credential-bearing redirects. Manual health writes reserve `agent:` and `report-import:` for internal keys. Real report processing stays disabled by default.
- **Maintenance.** Removed duplicate web clients, the duplicate video asset and a write on every document read. Test fixtures apply the checked-in migrations in order. The synthetic seed names its columns so schema additions do not break a fresh setup.

## Measurements

The login comparison uses the Vite production HTML entry point plus its JavaScript module preloads, compressed individually with Node gzip. Chromium confirmed the requests. Media, CSS and subsequent navigation are excluded. Deferring code accounts for the savings. Across all JavaScript chunks the build grew from 1,851,423 to 1,861,369 bytes.

| Workload                                                             |  Baseline | This branch |
| -------------------------------------------------------------------- | --------: | ----------: |
| Login JavaScript, bytes                                              | 1,068,693 |     328,938 |
| Login JavaScript, gzip bytes                                         |   317,530 |     102,020 |
| Existing-account provisioning, D1 statements                         |         4 |           1 |
| 25 prescriptions with two items each, D1 statements                  |       102 |           3 |
| Latest labs, full records returned for 2,000 results in 40 groups    |     2,000 |          40 |
| Hybrid search, 50 hits and 10 parents, D1 statements including audit |        62 |           4 |

The statement counts describe the specified paths. The hybrid test counts database calls and checks rank and citations. Selecting the latest lab in each group still requires examining the matching rows inside D1.

The following times are local medians in milliseconds. Each path ran once to warm up, followed by seven runs per version with alternating order. A single process ran baseline and changed services against the same migrated Miniflare database and installed dependencies. The fixture used 2,000 labs across 40 groups, 140 fluid logs and 140 urine logs over seven days, 25 prescriptions and a separate 100-item synthetic report. The comparison checked the returned counts, summary totals and local date. The timings include local emulator overhead and varied between runs. They do not predict production latency.

| Local operation                                   | Baseline (ms) | This branch (ms) |
| ------------------------------------------------- | ------------: | ---------------: |
| Read 100 draft report measurements                |        162.60 |            61.96 |
| Convert 2,000 timestamps to a local calendar date |        225.95 |             4.31 |
| Return the latest lab in each of 40 groups        |         43.35 |            16.81 |
| Build a weekly summary                            |        447.79 |            75.30 |
| Read 25 prescriptions and their 50 items          |      1,508.97 |            23.72 |

## Dependencies

A frozen install on pnpm 11 previously failed its build-script policy. `pnpm-workspace.yaml` explicitly permits esbuild and workerd and declines the unnecessary install hooks. Drizzle ORM moved from 0.44.7 to 0.45.4 and Vitest from 3.2.7 to 4.1.12. Scoped overrides select patched undici, gRPC, esbuild, minimatch and ws versions. The AI SDK stays on major version 5. Recheck the overrides when upstream dependencies change.

The pnpm advisory count fell from 34 (2 critical, 12 high, 16 moderate, 4 low) to zero for the tested lockfile. This check covers published advisories known to the registry at the time of the run. It cannot establish the absence of vulnerabilities.

The Python environment resolved 123 packages. `uv pip check` passed. Upgrading setuptools from 78.1.0 to 84.2.1 addressed five advisory entries in the original CPU installation. `pip-audit` still reports [CVE-2026-137940](https://nvd.nist.gov/vuln/detail/CVE-2026-137940) in Pillow 13.0.0 with no published fixed release. Bean and the inspected Docling, RapidOCR and torchvision code do not call the affected ImageMath operations. Recheck Pillow before processing untrusted documents. The audit used PyPI release numbers for the two CPU-specific PyTorch wheels.

## Verification

The baseline install failed on the pnpm build-script policy. Under concurrent workloads the baseline test run also had timeouts. Contention affected early runs on this branch, so the final run used one Vitest worker and the existing timeouts. No tests were disabled.

- `pnpm verify` runs Prettier, ESLint, both TypeScript configurations, Vitest, the seven Node OCR tests, the production web build and a Worker bundle dry run. All steps passed on Node 24.22.3 and pnpm 11.25.0. Vitest passed 457 tests with 44 opt-in cases skipped by default. The three Wrangler configurations each bundled successfully at 969.10 KiB gzip.
- Wrangler applied all 12 patient and five knowledge migrations to local D1. Drizzle metadata checks passed. SQLite tests exercise the upgrade from existing rows, a second seed run and foreign-key integrity. The local API smoke test covers profile, CRUD, invalid ownership input, idempotency, missing conversations and daily summaries.
- Regression tests cover token and origin checks, limits, sanitized errors, stale requests, retry dates, document leases, rollback on the second lab link, deletion and replay, medication revisions, knowledge publication, sync and query counts.
- The 12 Chromium scripts in `pnpm test:browser:reports` passed together on a disposable Worker with a mocked model. `pnpm test:studio:browser` passed separately. Coverage includes startup retry, disabled storage, keyboard dismissal, reduced motion, accessible control names, mobile overflow at 320 px, desktop layout, charts, medication history across pages, extraction review and account cleanup. Full accessibility conformance remains unverified.
- All ten Python parser tests passed on Python 3.12.14, including real scanned OCR and checkpoint resume. The pinned BGE test passed offline. The real retrieval test used the approved three-page [NIDDK example](knowledge/niddk-example.metadata.json), Docling, local BGE embeddings and disposable D1/R2. Both questions returned supporting passages with valid page references. Docling flagged the hierarchy at the page-batch boundary for review. This was a local development proof using a 2012 source.
- Three opt-in tests ran separately (Studio, BGE and real retrieval). The 41 remaining cases require external provider access. No live Gemini or Interfaze accuracy claim is made.
- A static review of 201 JavaScript and TypeScript source files found no cycles among 491 resolved relative import and re-export edges. It excludes dynamic imports and type-only paths.

Python reported seven third-party deprecation warnings. The production build retains a third-party Zod annotation warning. Rollup removes the unsupported comment and emits the bundle. No warning filter was added.

## Rollout and limits

1. Back up the target databases and rehearse on staging. Pause legacy uploads during the switch. Apply patient migration `0011_document_ownership.sql` before serving traffic with the new Worker. It adds a prescription lookup index and inserts missing document metadata for legacy reports. Existing classifications and revisions are preserved. Confirm there are no reports without a matching document for the same owner before resuming uploads. The demo seed is local only.
2. Verify the private R2 binding, queue producer, consumer and dead-letter queue. The consumer uses one message per invocation. The default processing limit is three attempts, with support for up to five. Monitor queue age, dead letters, stale processing leases and R2 cleanup failures. D1 and R2 have separate commit boundaries. Preserve the additive migration on rollback and reconcile uploads made by older code before re-upgrading.
3. Disable demo mode, configure Firebase or a trusted OIDC issuer, use HTTPS and secret bindings, and serve the web build and API on the same origin. Check multi-account login, sign-out and token expiry in staging. Firebase sessions can persist across restarts and offline token verification cannot detect revocation before expiry. Configure rate limiting at the edge because the in-memory limiter covers one Worker isolate.
4. Keep knowledge administration and the medical pilot restricted to approved identities. Use a single parser process per data directory. Keep real-data processing off pending clinical, privacy, retention and operational security reviews.

Local validation supports review and synthetic staging. Live provider accuracy, Google sign-in, Cloudflare quotas and queue behavior under production load, field Web Vitals, device-specific camera behavior and clinical suitability remain unverified. No remote database migration, deployment or publication of reference material was performed.
