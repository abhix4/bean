# Knowledge Phase 3 engineering acceptance

Phase 2.5 is concluded as an exploratory engineering milestone. Hierarchical experimental-v3 is the **provisional default for new local development ingestion**, balancing retrieval, preserved parent context and storage. The frozen [recipe](phase-3/frozen-hierarchical-v3.json) records its fingerprint, pinned embedding identity, 480-token children, 2,000-token parents and 70-token overlap. No thresholds or recipes were tuned using held-out scores. Semantic v3 remains available through the existing experimental recipe runner; pass [its raw recipe](phase-3/semantic-v3.recipe.json) with `--recipe`. The [raw hierarchical recipe](phase-3/hierarchical-v3.recipe.json) is also directly usable with that runner. `structure-bge-v1` and the production HTTP ingestion implementation remain unchanged.

**Medical evaluation, independent judgment review and independent clinical validation remain incomplete.** Engineering acceptance is not authorization for medical advice. Phase 4 has not begun.

## Implemented behavior

The existing knowledge service delegates retrieval to a bounded Worker-compatible module. Modes are vector, keyword (D1 FTS5/BM25), or hybrid. Each channel returns at most 50 candidates; equal-weight Reciprocal Rank Fusion uses k=60. D1 active-child, ready-version and embedding-identity checks apply before any result can surface. Keyword-only never invokes embeddings. Candidate truncation and post-candidate filters can reduce recall; this is not exhaustive corpus search.

Optional `lexical` reranking is a deterministic, free CPU solution using distinct whole-query-term coverage; `none` preserves RRF order. Authority weights multiply the rank score after lexical reranking and before selection. All source classes default to equal authority. A guideline shortcut applies 1.2 only when no explicit source weight overrides it. Explicit source and publisher weights range from 0–2. Guidelines, textbooks, drug labels, research papers, systematic reviews and the existing reference categories remain distinct. These are editorial preferences, not certified authority or source correctness. A zero weight de-prioritizes; use source-type filtering to exclude.

Metadata filtering supports disease and topic taxonomy tags (disease uses the existing topic tags), source type, publication year and inclusive ISO publication-date bounds. Missing dates are excluded when a date bound is requested; a year is never invented as a precise date. Year filtering can derive the year from an explicit date. Conflicting date/year input and reversed bounds are rejected. Optional new metadata is stored in the existing version metadata JSON; old artifacts are not rewritten.

Selection follows ranking. An eligible parent must be active, in the same ready version and embedding identity, contain the child's exact text and encompass its physical pages. A parent that exceeds the remaining budget falls back to the whole child. Oversized children are skipped; medical text is never truncated to fit. A parent already selected is included once. Normalized exact duplicate child and expanded-context text is suppressed while retaining full alternative citations. This does not detect paraphrases, certify cross-paragraph dependencies or reconstruct missing tables.

`contextTokens` is a strict budget for the selected **source text**, counted with the pinned BGE tokenizer (32–16,000; default 3,000). Citation serialization, model instructions and conversation history require their own downstream prompt allowance. `source` identifies the matching child; `contextSource` separately identifies expanded text. Alternate citations preserve title, publisher, version, URL, physical pages, headings and optional date/DOI/edition. Citation validation checks exact provenance membership, including alternates and expanded contexts, independent of object key order. It does not verify claim entailment, clinical correctness or publisher authenticity.

Evidence signals include selected-source count (distinct DOI, otherwise source URL), whole-term coverage, missing context and explicit insufficiency reasons. Siblings/versions with the same URL do not inflate source diversity, though alternate URLs for the same work can still do so. Defaults require one source and 0.1 lexical coverage; both are configurable engineering heuristics, not calibrated thresholds. Insufficient evidence returns `insufficient_evidence` and `abstain_and_request_better_sources`; results remain visible for inspection. No clinical confidence probability is calculated. No answer-generation or patient-facing RAG integration was added.

## Local migration and maintenance

Run from repository root:

```bash
pnpm knowledge:fts --action migrate
pnpm knowledge:fts --action backfill
pnpm knowledge:fts --action rebuild
pnpm knowledge:fts --action validate
```

These commands hard-code Wrangler `--local`, the existing local configuration, and `/tmp/bean-knowledge-local-state` (override with `--persist-to`). They cannot select remote execution. Migration adds a content-bearing FTS5 table and insert/update/delete triggers. Backfill inserts missing rowids idempotently; rebuild replaces FTS content from canonical chunks. Neither touches source documents, chunks, embeddings or publication state. Pause local ingestion writes while rebuilding. Validation lists index/triggers and runs the FTS integrity check.

All four commands ran successfully against the development D1. That persistent database currently has **zero knowledge chunks**, so nonempty trigger/backfill behavior is established separately by disposable local D1 integration tests. Nothing was automatically synchronized into it. Migration application alone never backfills existing documents. No remote deployment, provisioning, paid resource or cloud synchronization occurred.

New `knowledge:ingest` jobs use the frozen hierarchical v3 implementation, persist their recipe snapshot in the job identity/configuration and manifest, and retain exact source-span artifacts. Existing jobs without this setting resume with the original legacy path. Extraction checkpoints remain parent boundaries in this ingestion pipeline; the document-level experiment can preserve context across those checkpoints. This distinction is retained rather than silently changing existing artifacts.

## Authenticated retrieval API

The existing Firebase-authenticated, administrator-only route remains `POST /api/admin/knowledge/search`. Local mode additionally requires loopback. Responses are private/no-store. Example:

```json
{
  "query": "What qualifications apply to this recommendation?",
  "limit": 5,
  "debug": true,
  "options": {
    "mode": "hybrid",
    "rerank": "lexical",
    "contextTokens": 3000,
    "expandParents": true,
    "topic": "chronic-kidney-disease",
    "publicationDateFrom": "2020-01-01",
    "minimumSources": 2,
    "minimumLexicalCoverage": 0.1,
    "authority": {
      "sourceWeights": {
        "guideline": 1.2,
        "textbook": 1,
        "drug_label": 1.1,
        "research": 0.9
      }
    }
  }
}
```

The response includes `data`, `evidence`, and `claimSupportValidated:false`. With `debug:true`, it also includes parsed options, raw vector similarity, raw BM25 (lower is better), RRF score/rank, lexical coverage, authority multiplier, final ranking score/rank, filter and selection reasons, duplicate decisions, selected token counts/context citations and timing. Debug reports are returned only to the authorized requester; query text and source text are not added to persistent retrieval logs. Existing logs retain model identity, count and duration.

## Exploratory chapter comparison

`pnpm knowledge:eval:phase3` uses the existing cached 22-page chapter extraction and offline pinned BGE model. It writes [raw rankings and metrics](phase-3/benchmark.json). The comparison reuses `scoreChunks` and exact verified source spans from the existing framework. All modes search the same 64 hierarchical-v3 children and the same 12 development questions with identical candidate judgments. No held-out report or score is loaded. Raw child retrieval is compared with no reranking, authority boosts or parent expansion; integration tests exercise those features separately. BM25 indexes all 44 parents and 64 children, filtering matches to children just as the service does. BM25 is measured with local SQLite FTS5; D1 FTS behavior is separately integration-tested.

| Mode    | Recall@5 | Precision@5 |  MRR@5 | nDCG@5 |
| ------- | -------: | ----------: | -----: | -----: |
| Vector  |   0.9167 |      0.2000 | 0.6556 | 0.7202 |
| Keyword |   1.0000 |      0.2167 | 0.9583 | 0.9626 |
| Hybrid  |   1.0000 |      0.2167 | 0.8500 | 0.8874 |

Keyword ranks these preliminary passages best. Hybrid improves over vector here but does not outperform keyword. One chapter, non-exhaustive agent-reviewed candidate judgments and repeated source terminology cannot establish generalization, clinical safety or independent medical validation. The frozen settings were not adjusted after this comparison. No existing embedding artifacts were overwritten or reindexed.

## Verification and rollback

The complete deterministic suite passed 353 tests, with 43 optional/live tests skipped. Knowledge acceptance covers nonempty local D1 insert/update/delete triggers, repeated backfill, publication/date filters, active/retired version visibility, duplicate alternate citation validation and tamper rejection, authenticated API configuration, multi-child parent expansion, strict budget fallback, source authority ordering and insufficient evidence. Local ingestion tests prove oversized text uses hierarchical v3 while explicit legacy rollback retains its original rejection behavior. Typechecking and targeted ESLint checks pass. Live clinical/model evaluations were not run.

For retrieval rollback, request `mode:vector`, `rerank:none`, `expandParents:false`, no authority weights and no metadata filters. This restores the vector candidate channel; scores are still labeled as ranking signals and duplicate/budget safeguards remain. To reproduce the exact earlier implementation, restore the earlier retrieval service code; do not modify source artifacts. The additive FTS table can remain unused. To remove it locally after stopping writers, drop its three triggers and then its virtual table; keep migration bookkeeping consistent or use a fresh isolated local persistence directory. Never edit an already-applied migration on an existing database.

For ingestion rollback, pass a config JSON containing `{"chunking":"structure-bge-v1"}` to `knowledge:ingest ... --config file.json`; use a new local job. Existing production artifacts, version IDs, original PDFs and the legacy chunker remain intact. Retain the frozen recipe file and job manifests when comparing or rolling back. Development experiment outputs and local FTS maintenance are explicit commands, not startup side effects.
