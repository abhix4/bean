# Phase 2 — Health services

## Foundation audit

| Area                | Finding and action                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React / Vite / Hono | Working; retained existing projects and mobile UI.                                                                                                                      |
| D1                  | Local DB binding works. Remote database ID is still a placeholder; deployment needs a real database.                                                                    |
| Drizzle             | Existing eight tables, foreign keys, owner/date indexes, unique owner/idempotency indexes are sufficient. Existing migration verified locally; no schema change needed. |
| Shared validation   | Present; extended with partial-update handling, supported marker/unit pairs, resource identifiers and bounded history queries.                                          |
| Environment         | Firebase browser config and Worker settings remain separate. Secrets were neither printed nor replaced. `.env.example` documents Worker settings.                       |
| Development         | Root pnpm scripts work. D1 tests use isolated, disposable Miniflare databases with synthetic users.                                                                     |
| Authentication      | Existing Firebase ID token verification retained; identity comes from middleware, not request bodies.                                                                   |

No infrastructure, model integration, or clinical recommendation behavior was added.

## Request lifecycle

1. Hono middleware verifies the existing Firebase token (or explicit localhost-only demo identity) and supplies `userId`.
2. `routes/health.ts` parses route/query metadata and calls the service. Routes contain no SQL or arithmetic.
3. The service validates values with Zod, normalizes measurement timestamps to UTC, merges and validates partial updates, and decides whether a retry conflicts with the saved record. Calculations use deterministic TypeScript.
4. The repository closes over the trusted user ID. Drizzle SELECT, UPDATE and DELETE operations include owner predicates; inserts set the owner from that closure. Database indexes enforce retry uniqueness even for concurrent requests.
5. D1 persists the record. Creation time remains separate from measurement time. Services build factual results; routes return JSON envelopes.

The repository is a compact factory for all five domains rather than five copies of the same SQL. The service exports fluid, urination, blood pressure, laboratory and profile factories, plus the aggregate health service. Existing agent callers retain their compatibility facade; Phase 2 does not require or call an LLM.

Updates and deletes of absent or foreign-owned records return the same 404. Profile updates use a D1 batch so both underlying tables change atomically. Profile deletion cascades through owned records and conversations; it does not delete the Firebase account.

## Endpoint contract

| Method               | Path                                                                         | Result                                                 |
| -------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------ |
| GET / PATCH / DELETE | `/api/profile`                                                               | Read, partial update, delete profile and owned data    |
| GET / POST           | `/api/fluids`, `/api/urine`, `/api/blood-pressure`, `/api/labs`, `/api/logs` | Paginated history / create                             |
| GET / PATCH / DELETE | Each collection followed by `/:id`                                           | Read / partial update / delete owned measurement       |
| GET                  | `/api/summary/daily?date=YYYY-MM-DD`                                         | Local calendar day; defaults to today                  |
| GET                  | `/api/summary/weekly?date=YYYY-MM-DD`                                        | Seven local calendar dates ending on the selected date |
| GET                  | `/api/blood-pressure/analytics/summary`                                      | Latest reading and descriptive averages                |
| GET                  | `/api/labs/analytics/history?marker=Creatinine`                              | Chronological records grouped by exact original unit   |
| GET                  | `/api/labs/analytics/latest`                                                 | Latest measurement per marker and exact unit           |

History query parameters: `from` (inclusive ISO timestamp), `to` (exclusive ISO timestamp), `page` (default 1), `limit` (default 50, maximum 100), `order` (`asc` or `desc`). Labs additionally support `marker` and `unit`. Filters apply in SQL before pagination. Invalid ranges or units return 400. Ordering uses measurement time, creation time and ID to stabilize ties.

Health logs are self-reported records with a required free-text description and optional 1–10 intensity, location, duration and notes. Enter them manually in the Logs tab or ask chat to record an event such as palpitations or dehydration. Chat only exposes its health-log tools for an explicit logging request and verifies supplied details against the current message; casual mentions are not saved. Health-log history is available to the agent as a read-only tool. These entries do not establish a diagnosis.

Successes use `{ "data": ... }`. Lists add `{ "meta": { "page", "limit", "total", "hasMore" } }`. Creates return 201 and a Location header; reads, updates and deletes return 200. Invalid input is 400, missing/foreign records 404, and conflicting idempotency payloads 409. Central errors use `{ "error": { "code", "message", "details"? } }`.

Create requests require `Idempotency-Key`. Repeating the same normalized payload and key returns the same record; a different payload with that key is rejected. Manual form retries retain their key.

## Examples

Use a Firebase ID token in `BEAN_ID_TOKEN`, or omit Authorization for an explicitly configured local synthetic demo. No token value should be committed or printed.

```bash
curl http://localhost:8787/api/fluids \
  -H "Authorization: Bearer $BEAN_ID_TOKEN" \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: fluid-example-001' \
  -d '{"amountMl":250,"fluidType":"Water","measuredAt":"2026-12-19T10:00:00+05:30"}'
```

Synthetic response (generated identifiers and creation time vary):

```json
{
  "data": {
    "id": "5f299eae-d987-41f0-bcb9-838c817bb46d",
    "measuredAt": "2026-12-19T04:30:00.000Z",
    "createdAt": "2026-12-19T05:00:00.000Z",
    "amountMl": 250,
    "fluidType": "Water"
  },
  "warnings": []
}
```

```bash
curl 'http://localhost:8787/api/fluids?from=2026-12-18T18%3A30%3A00Z&to=2026-12-19T18%3A30%3A00Z&limit=20&page=1' \
  -H "Authorization: Bearer $BEAN_ID_TOKEN"
curl -X PATCH http://localhost:8787/api/fluids/5f299eae-d987-41f0-bcb9-838c817bb46d \
  -H "Authorization: Bearer $BEAN_ID_TOKEN" \
  -H 'Content-Type: application/json' -d '{"amountMl":300}'
curl 'http://localhost:8787/api/summary/weekly?date=2026-12-19' \
  -H "Authorization: Bearer $BEAN_ID_TOKEN"
```

An empty history response is:

```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 0, "hasMore": false }
}
```

A request for a missing or another user's record returns:

```json
{ "error": { "code": "NOT_FOUND", "message": "Record not found" } }
```

## Calculation and validation decisions

- Inputs require positive finite fluid amounts and positive integer blood pressure readings, without rejecting unusual readings solely for being outside typical ranges. Unusual fluid/output/BP values are retained and accompanied by validation warnings, not diagnostic labels.
- Urine volume may be absent/null or a measured zero. Unknown output stays null; output totals report only recorded volumes alongside coverage counts. No volume is inferred from frequency. Empty histories do not imply measured zero intake/output.
- The shared `labUnits` map defines accepted units per biomarker. Original spelling is stored. Histories and latest results group by marker **and unit**. No automatic conversions or cross-unit numerical comparisons occur.
- Calendar ranges use the user's IANA zone. Boundary search handles 23-hour, 25-hour and skipped local dates. Weekly summaries mean seven calendar dates, not 168 elapsed hours. Range ends are exclusive.
- Blood pressure averages are descriptive arithmetic means with a sample count and mmHg unit; no health score, staging or diagnosis is generated.
- Date filters use absolute ISO timestamps; summary `date` uses the profile's local calendar. Every saved measurement time is normalized to UTC.

## Frontend

The existing 430px container, four destinations and styling are preserved. The API adapter unwraps envelopes and handles structured errors. Record retrieval follows all API pages so totals, client-side date filters and exports are complete. Manual forms use supported-unit selections, preserve retry keys, and retain error messages. Record loading, empty states and save/delete success feedback are provided. Measured zero urine output displays as `0 ml`.

## Verification and limits

Run `pnpm db:migrate`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm build`. Miniflare tests need permission to open a local runtime port. The D1 suite executes the real migration with isolated synthetic Alice/Bob accounts; it never reads your development Firebase credentials or patient data. It covers all four REST categories, ownership, CRUD, filtering, pagination, idempotency, profile isolation/deletion, units, empty data, unknown/zero output, UTC normalization and DST boundaries. Existing Firebase tests cover rejection of unauthenticated requests without demo fallback.

Remaining operational limits: remote D1 is not provisioned; public rate limiting remains per isolate; live Firebase login needs the configured project. Large frontend histories are loaded page-by-page in full for the current client-side filters/export; a virtualized server-filtered UI is a future scaling improvement. No live clinical data or Gemini call is needed to use or test these health services.

## Changed files and results

Created:

- `apps/api/src/routes/health.ts` — health REST routes.
- `apps/api/src/utils/errors.ts`, `utils/http.ts`, `utils/dates.ts` — domain errors, centralized HTTP errors, local calendar boundaries.
- `apps/api/tests/phase2.test.ts` — isolated D1 repository/service/REST integration suite.
- `docs/phase-2.md` — audit, contracts, examples and engineering decisions.

Modified:

- `apps/api/src/repositories/health.ts` — owner-scoped CRUD, ranges, pagination, profile batches.
- `apps/api/src/services/health.ts` — domain services, summaries, retries and unit grouping.
- `apps/api/src/index.ts` — health route mounting, profile bootstrap, centralized errors.
- `packages/shared/src/index.ts` — validation, supported units and API types.
- `apps/web/src/main.tsx` — envelope handling, paged history retrieval, loading/errors, unit selection and retry-safe manual forms.
- `apps/web/vite.config.ts` — optional backend origin for isolated previews; default dev proxy unchanged.
- `tests/health.test.ts`, `tests/smoke.mjs`, `tests/browser.mjs`, `vitest.config.ts` — test contracts and suite discovery.
- `package.json`, `pnpm-lock.yaml` — Miniflare test dependency, reusing the Wrangler runtime.
- `README.md` — Phase 2 reference and revised history API documentation.

Final results: **31/31 tests passed**, including **17 real-D1 integration cases** and existing validation/authentication tests. Type checking, ESLint, Prettier checks and Vite production build passed. The Worker production bundle passed `wrangler deploy --dry-run`; nothing was deployed. Existing local migrations were verified, and the same migration applied successfully to the isolated preview database. API smoke checks and mobile browser checks passed against that preview; its temporary servers were stopped afterward. The build emits existing third-party Zod comment warnings, without failing.
