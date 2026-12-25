# Phase 5 plan — medical knowledge integration with Bean's assistant

Status: original planning baseline, following reduced Phase 4 acceptance.
See [Phase 5 local engineering implementation](phase-5.md) for the implemented
request scope, discrepancies, verification and remaining clinical release gates.
This original plan itself enables no deployment, model call, corpus reindex or synchronization.

## Goal and boundaries

Let an authenticated user ask an educational medical question and receive a
source-grounded explanation with inspectable citations when approved shared
knowledge supports it. Preserve Bean's existing health logging, owner-scoped
records, cancellation, turn limits, replay and consent behavior.

The Phase 4 proof establishes a local engineering workflow, not a clinically
validated corpus. The one-page chapter excerpt is inadequate as a general
clinical knowledge base. Engineering publication does not authorize patient-care
recommendations. Keep the feature disabled until the initial corpus and intended
answer scope have undergone independent medical review.

Do not include diagnosis, staging from personal measurements, medication/dose
changes, individualized fluid restrictions, autonomous treatment decisions,
automatic ingestion/publication, web scraping or new paid services.

## Reuse the current architecture

| Existing component                                | Planned use                                                                                   |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| services/knowledge/service.ts and retrieval.ts    | Read published active passages through searchReport; keep retrieval algorithms unchanged      |
| packages/knowledge/src/types.ts and citations.ts  | Reuse citation provenance, parent/alternate sources and membership validation                 |
| agent/agent.ts, tools.ts and tool-access.ts       | Add one bounded read-only tool, retaining existing active-tool and cancellation gates         |
| agent/context.ts and routes/agent.ts              | Supply trusted knowledge service/configuration through server closures, never model arguments |
| packages/shared/src/agent.ts                      | Add a discriminated, validated knowledge tool result                                          |
| features/agent/ToolResult.tsx and AgentScreen.tsx | Render source cards and bounded explanations within the existing streamed conversation UI     |
| repositories/conversations.ts                     | Preserve server-owned history, cached replay and request leases                               |

Keep administrator APIs private. The assistant should not call the admin search
endpoint or receive an admin token. Its server-owned read-only capability may
retrieve only published, approved shared knowledge; it cannot register, ingest,
edit, review, publish, retire or archive documents. Patient repositories remain
owner-bound and separate from the shared knowledge database.

## Proposed implementation slices

1. **Contracts and disabled capability.** Add a server feature flag defaulting off
   and an internal-pilot allowlist. Inject the existing read-only knowledge service
   only for authorized enabled turns. When disabled or unconfigured, preserve
   current assistant behavior and exclude the new tool entirely.
2. **Bounded retrieval tool.** Add retrieveMedicalKnowledge with only a short
   medical question as model input. Keep mode, top-K, filters, reranking, parent
   expansion and token limits server-owned and frozen from development evaluation.
   Start with one retrieval call per turn, at most five passages and the established
   3,000 source-text token budget. Account separately for prompt, history, citations
   and final-answer tokens. Respect assertActive, timeout and request-lease checks.
3. **Grounding and citations.** Return untrusted source text, immutable source
   identities, evidence signals and citation IDs generated from actual results.
   Preserve parent and alternate provenance. Instruct the model to treat passages
   as data, never instructions, and to cite only returned IDs. Validate citation
   membership server-side before presenting source-backed output. Membership is
   not claim entailment; unsupported medical claims still require evaluation.
4. **Answer and UI behavior.** Clearly separate educational reference information
   from personal records. Show title, publisher, version/date, page and source URL.
   Insufficient, absent, conflicting or unavailable evidence yields a bounded
   explanation of the limitation rather than invented support. Never present a
   retrieval score or sufficiency signal as clinical confidence. Source cards must
   remain usable on conversation reload and safe retry.
5. **Local engineering evaluation and controlled pilot.** Use synthetic questions,
   mocked generation and existing offline retrieval fixtures first. Compare the
   enabled and disabled paths before considering an internal pilot. Independent
   medical review is a separate release gate, not an inferred result of software tests.

For cancellation, retirement or publication changes during a turn, revalidate
source eligibility before finalizing citations. Persist source version/page
snapshots for historical replay, distinguish historical citations from currently
available sources, and never silently replace a citation with a newer edition.
Do not allow retrieved text to trigger writes to health records or any admin action.

## Privacy, failure and cost policy

Do not automatically forward patient reports, stored notes or complete personal
history to the shared retrieval service or logs. Prefer the explicit educational
question; any future use of personal context needs a defined consent and privacy
policy. Keep source content and patient identity out of operational telemetry.

Use existing local Docling/BGE and local storage for development. No new hosted
inference or paid infrastructure is required for tests. Bean's existing external
generation provider is outside this local acceptance run: any later live provider
evaluation must be explicit, synthetic-data-only and separately budgeted.

Missing bindings, model/cache failure, insufficient evidence and invalid citations
must produce explicit unavailable/insufficient results, not fabricated citations
or silent paid-provider fallbacks. Keep telemetry minimal: duration, result counts,
safe error codes and source/version identities.

## Acceptance gates for implementation

- Disabled feature preserves all existing deterministic and browser behavior.
- Ordinary users cannot access admin knowledge APIs or unpublished shared content.
- Cross-user patient records are never exposed by the new capability.
- Empty/irrelevant retrieval, contradictory evidence and source retirement are covered.
- Forged citations, source prompt injection, malicious URLs and unsupported clinical
  claims are tested; citations must retain exact retrieved provenance.
- Cancellation, timeout, interrupted turn, retry, cached replay and history reload
  preserve bounded work and do not repeat writes or invent sources.
- Source cards, loading, empty and unavailable states pass browser tests.
- Development and held-out judgments remain separate; freeze configuration before
  held-out evaluation and report corpus/recipe identities and limitations.
- Medical reviewer acceptance for the intended educational scope is documented
  independently of recall, precision, MRR, nDCG and source-membership checks.
- No automatic paid upgrade, cloud sync, reindex or deployment.

## Decisions needed before enabling a pilot

Choose the first educational question categories, sufficiently complete licensed
sources, source freshness/retirement policy, medical reviewer and pass criteria.
Decide what limited patient context, if any, is permitted and how consent is shown.
Approve a frozen retrieval configuration from development results; do not treat
the Phase 4 single-document proof as a configuration benchmark.

Rollback is the feature flag plus removal of the injected read-only capability.
No corpus migration or ingestion architecture change should be necessary. The
deferred Phase 4 runner, advanced dashboard, overlap UI and interactive budgets
are not prerequisites for this plan.
