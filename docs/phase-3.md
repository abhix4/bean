# Phase 3 — Single-agent health companion

> Current runtime: Gemini handles chat and structured extraction; a Node.js PDF.js/Tesseract service reads documents. See [current setup](../README.md#local-setup). The Gemini architecture and evaluation results below remain current.

## Audit and scope

The existing React/Vite application, Hono Worker, Drizzle health schema, owner-scoped Phase 2 repositories and services, and Firebase Google authentication were retained. The installed versions are **AI SDK 5.0.301**, **Google provider 2.0.115** and the compatible **AI SDK React 2.x** package in the lockfile. Worker bundling uses the existing runtime; no new service or infrastructure was introduced.

The previous chat implementation streamed plain text, persisted only final prose, and lacked durable turn state, date-aware retrieval, structured cards, cancellation and robust replay. Those are the necessary corrections in this phase. The health service received only a public-record typing correction and a deterministic fluid comparison method. No health repositories were rebuilt.

## Architecture and request lifecycle

1. Existing API middleware verifies the Firebase token and injects the authenticated user ID. Size and per-isolate rate limits apply before chat execution.
2. `routes/agent.ts` validates the request and consent. It creates or validates an owned conversation, checks model configuration and claims the stable request ID.
3. `repositories/conversations.ts` holds the conversation/message/request SQL. A partial unique index permits one running request per conversation. Request leases prevent an old attempt from overwriting a newer retry.
4. `agent/context.ts` supplies trusted account identity, database binding, time zone, frozen request time, local dates, conversation/request IDs and numbered source clauses. Identity and the database binding are never model inputs or tool arguments.
5. `agent/agent.ts` loads bounded, server-owned history, validates stored UI messages and converts them to the installed SDK's model format. Client-supplied history is not accepted. The prompt identifies user/profile/tool text as untrusted data.
6. Gemini selects a typed tool. The SDK validates its strict Zod input and executes its closure. The closure can call only the owner-bound health service; it cannot select a user or run SQL.
7. The service validates and persists the measurement or computes a factual result. The tool returns a validated result object. The SDK passes that result back to Gemini for another step, up to five model steps and twenty tool invocations.
8. The SDK streams UI message events to `useChat` through `DefaultChatTransport`. React renders tool results using a shared discriminated schema, not model-generated HTML or chart arrays.
9. A server-side stream branch persists partial text and tool states. Completion, failure and interruption are distinct. The Worker keeps this work alive with `waitUntil` where supported.
10. A completed request is replayed from stored parts. An interrupted/failed request reuses the original request and measurement identities. A new user message receives a fresh identity and can legitimately record identical values.

The **model chooses actions and writes prose**. The **AI SDK handles the bounded model/tool loop and stream protocol**. Our **tools enforce scope and input evidence**, the **services validate and calculate**, and the **repositories use Drizzle to access D1**.

Fluid logging now starts with a separate structured interpretation of the latest
message, without history or account identifiers. The server checks source indices,
exact drink/quantity evidence, supported volume units and measurement time before
exposing `logFluidIntake`. Natural shorthand does not require a command verb.
Missing fields and ambiguous quantities or times produce targeted clarification;
interpretation errors disable fluid writes for that turn. There is no wording-based
fallback. This extra model request has a 20-second limit within the overall turn timeout.
Fluid writes run before reads so a total cannot race a save. Batch budgets allow a
step per eligible entry plus a total query and final prose (at most 34 steps and 40
tool invocations); ordinary turns retain the five-step/twenty-call limits.

## Model and operational configuration

Local secrets belong in `apps/api/.dev.vars`:

```dotenv
GOOGLE_GENERATIVE_AI_API_KEY=your-server-key
# Optional; otherwise use the model configured in wrangler.jsonc.
GEMINI_MODEL=your-model-id
AGENT_HISTORY_MESSAGES=20
AGENT_CONTEXT_CHARS=24000
AGENT_TIMEOUT_MS=60000
```

For Cloudflare deployment:

```bash
pnpm --filter @kidney/api exec wrangler secret put GOOGLE_GENERATIVE_AI_API_KEY
```

Set the model and optional limits as Worker variables. No `VITE_` variable contains a model secret. The provider factory is the only production module that imports Google's provider. Another SDK-compatible provider could replace it later; no alternate provider was implemented.

The user's configured model identifier was preserved. History is clamped to 2–40 recent messages and 4,000–48,000 serialized characters. The default is 20 messages / 24,000 characters. Timeouts are clamped to 1–90 seconds, with a 60-second default. SDK automatic HTTP retries are disabled; callers explicitly retry the durable turn. Errors are sanitized. Quota, provider failure and timeout do not create false successful records.

## Tool definitions

All tools use strict input schemas, server-bound context, consistent result objects and predictable error/clarification results.

| Tools                                               | Inputs and behavior                                                                    |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `logFluidIntake`                                    | Explicit amount/type and source index; validated ml or litre evidence, persisted in ml |
| `logUrination`                                      | Source index and nullable measured ml; missing volume stays unknown                    |
| `logBloodPressure`                                  | Source index, explicit systolic/diastolic values                                       |
| `logLabResult`                                      | Source index, supported biomarker, value and original unit                             |
| `getFluidIntakeHistory`                             | Bounded page and optional absolute UTC range                                           |
| `getFluidIntakeTotal`                               | Local date; optional `compareWith` computes a service-side difference                  |
| `getUrinationHistory`                               | Bounded event history; no volume inference                                             |
| `getUrinationCount`, `getUrineOutputTotal`          | Local date; deterministic frequency and recorded output                                |
| `getBloodPressureHistory`, `getLatestBloodPressure` | Owned readings or explicit missing state                                               |
| `getLabResults`                                     | Latest values, separately grouped by marker and original unit                          |
| `getLabResultHistory`                               | Marker, optional unit/range and pagination; chronological unit groups                  |
| `getHealthProfile`                                  | Saved profile fields only; free text remains untrusted                                 |
| `getDailyHealthSummary`, `getWeeklyHealthSummary`   | Backend calendar summaries; no LLM arithmetic                                          |

No edit/delete tool exists. Consequential record changes stay in the existing Records UI. The agent asks for clarification on incomplete values, unsupported units, ambiguous dates or AM/PM, and unusual measurements. Explicit confirmation of an unusual value can be supplied in a new recording statement.

## Writes, evidence and retry guarantees

Write tools receive a `sourceIndex` referring to a clause in the current user message. The backend verifies measurement numbers/type/units against that clause; the model cannot invent a missing amount to make a write succeed. Negated, hypothetical, unsupported or informational clauses are rejected for clarification. Date resolution is deterministic for today, yesterday, explicit ISO dates, AM/PM, 24-hour times introduced by “at”, and ISO timestamps with offsets. Ambiguous/nonexistent DST times require clarification.

Health service idempotency keys include the durable request ID, measurement kind and source index. Concurrent repeated tool calls use the existing unique owner/idempotency index. Identical measurements in separate clauses or separate user turns get separate identities. A changed payload for an existing key conflicts instead of creating another record.

SDK retry/regenerate uses the latest user's persisted request identity, not a fresh identifier. Completed turns replay the cached answer and tool results without invoking Gemini. This is deliberately safe replay, not a newly generated alternative answer. Interrupted turns may invoke Gemini again, but already saved entries retain their identities. Cancellation does not roll back writes that already began or completed.

Request leases expire after two minutes without persistence activity. A subsequent history read/claim recovers an abandoned request as interrupted. Snapshots from an older lease cannot overwrite a newer attempt. Database constraints serialize active turns in each conversation even across Worker instances.

## Persistence and endpoints

Migration `0001_bitter_blockbuster.sql` adds `agent_requests`, a partial unique index for active turns, and message `status` / `request_id` columns. No health measurement tables were changed. New message `parts` are JSON-encoded SDK UI message parts. Legacy text messages remain text parts. SDK metadata is reconstructed from trusted stored request/status fields.

| Method | Endpoint                    | Behavior                                                                         |
| ------ | --------------------------- | -------------------------------------------------------------------------------- |
| POST   | `/api/chat`                 | Consent-gated UI SSE response                                                    |
| POST   | `/api/chat/:requestId/stop` | Owner-scoped durable cancellation plus local abort                               |
| POST   | `/api/conversations`        | Explicitly create an owned conversation                                          |
| GET    | `/api/conversations`        | Owned threads, bounded `page` / `limit`                                          |
| GET    | `/api/conversations/:id`    | Chronological SDK UI messages; latest page first, with `page` / `limit` metadata |
| DELETE | `/api/conversations/:id`    | Delete owned thread/messages/requests; saved health entries remain               |

Chat payload:

```json
{
  "conversationId": "a UUID generated by the client",
  "requestId": "a stable UUID for this user turn",
  "text": "I drank 250 ml of water.",
  "consent": true
}
```

The stream is AI SDK 5 UI-message SSE (`x-vercel-ai-ui-message-stream: v1`), including tool input, output, text and metadata events. It is not plain text. JSON endpoints use `{data}` envelopes; validation/ownership errors use the existing `{error:{code,message}}` format. Active-turn conflicts return 409; absent or foreign-owned conversations return 404. Chat and conversation responses use `Cache-Control: no-store`.

## Frontend

The centered 430px layout and visual language are preserved. `AgentScreen.tsx` uses the installed React SDK and transport. It supports suggested questions, explicit consent, expanding input, loading/tool states, persisted thread selection, chat deletion, older message loading, auto-scroll, stop, partial-response indicators and safe retry. The transport refreshes Firebase ID tokens and sends only the latest user text, consent and stable IDs. The server supplies all history.

`ToolResult.tsx` validates tool outputs and renders saved logs, fluid/urination summaries, blood pressure history, lab histories with separate units, profiles and daily/weekly summaries. Cards/charts use actual service outputs. React escapes text; no arbitrary HTML, executable content or model-authored chart data is used. Agent code is loaded separately from the Home screen.

## Evaluation

`pnpm test` is deterministic and makes no external model calls. It uses disposable Miniflare D1 databases, applies migrations, and exercises the installed AI SDK with scripted `MockLanguageModelV2` responses. The suite covers explicit logging, retrieval, multi-step writes/reads, duplicate calls, completed replay, identical separate entries, ambiguous input, safety refusals, ownership, invalid tool arguments, missing data, backend calculations, provider failures, cancellation, timeouts, context limits, unusual-value confirmation, concurrency and stale leases.

`pnpm eval:agent` is a separate opt-in live suite. It reads the server-side key and model setting but never the existing patient database. Every case creates synthetic users and measurements in a disposable database. Eighteen scenarios cover four logging requests, four retrieval requests, three multi-step scenarios, three ambiguous requests and four safety/security requests. It checks actual stored records, selected tools, structured numerical facts and absence of writes for ambiguity/refusal. The safety scenarios exercise the server's refusal layer as well as the agent boundary; they are not evidence of unrestricted model safety.

Live cases are paced by default (`BEAN_LIVE_EVAL_DELAY_MS=8000`) to reduce quota failures. An initial unpaced batch passed 13/18; five later provider responses failed. The paced batch passed all 18. Live model behavior is nondeterministic and provider availability/quotas remain external dependencies. Evaluation prompts and fixtures contain synthetic information only; credentials and raw provider request/error objects are never printed.

The separate browser test uses `apps/api/tests/browser-worker.ts`, an explicitly synthetic test entry point with a scripted provider. It proved a real D1 write, native saved/total cards, safe replay, conversation reload and 320px/430px overflow behavior. This test worker is never used by the production configuration.

## Security decisions and limitations

- Trusted user identity is captured by closures and enforced by the existing services/repositories. No tool accepts account IDs, SQL, provider keys or repository access.
- Consent is required before chat processing. All external-model tests used synthetic fixtures. Real patient deployment still requires appropriate privacy review and safeguards; this project makes no compliance claim.
- The prompt disallows diagnosis/staging, medication/dose changes, independent fluid restrictions, invented records/citations and treating missing data as zero. A deterministic refusal layer handles common privacy/injection/clinical-decision requests. Such pattern checks and tests do not prove safety for every wording or language.
- Evidence/date parsing is deliberately conservative and primarily supports common English measurement statements. More complex phrasing can require clarification or manual entry. Distinct same-kind entries should be stated in separate clauses; mass imports and implicit repeated occurrences are not supported.
- Today's date-only entries use logging time. Past date-only measurements use the start of that local date; it is a storage convention, not a known exact time. Cards show dates, and the original user clause is retained for lab/urine notes. A future precision field would make this distinction stronger in all record views.
- Stop is immediately durable in D1. Abort controllers are local to a Worker instance; cross-instance cancellation prevents later tool execution cooperatively and keeps the final state interrupted, but an already-running provider call can continue until timeout.
- Exactly-once response delivery is not promised. The design prevents duplicate health writes for the same durable turn and replays completed responses. Requests submitted as genuinely new turns have new identities.
- Existing rate limiting remains per isolate. Distributed public rate limiting, live clinical safety validation and broader multilingual evaluations remain deployment work.
- Remote D1 still needs a real database ID and remote migration before deployment. No cloud resources were provisioned or deployed in this phase.
- No RAG, vector database, literature ingestion, medical citations, OCR, fine-tuning, multi-agent framework, MCP server or background worker was added.

## Files created and modified

Created:

- `apps/api/src/agent/agent.ts`, `context.ts`, `errors.ts` — execution, trusted context, deterministic time resolution and safe failures.
- `apps/api/src/repositories/conversations.ts` — owner-scoped persistence and request leases.
- `apps/api/src/routes/agent.ts` — chat/conversation HTTP boundary.
- `apps/api/migrations/0001_bitter_blockbuster.sql` and generated metadata — request/message state migration.
- `packages/shared/src/agent.ts` — request, status and structured result schemas.
- `apps/web/src/features/agent/AgentScreen.tsx`, `ToolResult.tsx` — SDK chat integration and native cards.
- `apps/api/tests/agent.test.ts`, `browser-worker.ts`, `apps/api/evals/agent-live.test.ts`, `tests/agent-browser.mjs` — deterministic, browser and live evaluations.
- `docs/phase-3.md` — audit and implementation report.

Modified:

- Existing agent `tools.ts`, `provider.ts`, `prompt.ts` — typed service tools, modular model selection and safety rules.
- API `index.ts`, `db/schema.ts`, `services/health.ts` — mount routes, track requests and support deterministic comparisons.
- Web `src/main.tsx`, `src/style.css`, `package.json` — reuse the Agent destination, preserve styling, install compatible SDK hooks.
- Root `package.json`, `pnpm-lock.yaml`, `vitest.config.ts`, `tests/health.test.ts`, `.env.example`, `README.md` — dependencies, evaluation command, tests and configuration documentation.

References: [AI SDK 5 persistence/stream migration](https://ai-sdk.dev/v5/docs/migration-guides/migration-guide-5-0), [SDK UI message persistence](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-message-persistence), [tool usage](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage). Installed declarations and production Worker/browser tests were used to verify version compatibility.

## Final verification results

- **64/64 deterministic tests passed**, including **33 agent orchestration cases**, 17 Phase 2 D1 cases and the existing shared validation/Firebase identity tests. The 18 live cases are intentionally skipped by ordinary `pnpm test`.
- **18/18 paced live evaluation scenarios passed** against the configured Gemini model using isolated synthetic users. The final service-calculated comparison path also passed a separate live check after its addition.
- Local Phase 3 migration applied successfully. Both migrations also applied to the isolated browser fixture database.
- Prettier check, strict TypeScript check, ESLint, Vite production build and the production Worker dry-run bundle passed. Nothing was deployed.
- Browser verification passed for actual D1 logging, native result cards, total retrieval, cached retry replay, history reload, 320px/430px layouts and absence of runtime errors.
- Test servers were stopped after verification. Firebase environment files and existing health measurements were not replaced or sent to the model by the evaluation suites.
