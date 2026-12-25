# 1175051.pdf: source review and exploratory retrieval evaluation

The user supplied a 22-page PDF. All extraction, embedding, retrieval and artifact generation runs locally and offline. No production chunker or indexed document was changed; no Cloudflare synchronization or deployment was performed.

## Verified metadata and reuse

- Title: **Chronic Kidney Disease: Etiology, Pathophysiology, and Management Strategies to Increase Quality of Life**.
- Authors: Kogila Supramanian, Mahendran Sekar and Nor Safwan Hadi Nor Afendi.
- Publisher: IntechOpen; publisher chapter page lists publication on 9 May 2024.
- DOI: **10.5772/intechopen.1005083**.
- Source: <https://www.intechopen.com/chapters/1175051>.
- Original SHA-256: `fe591ab5678560f329df975228400e37590ad8f67f5354f678bc61f1f9208d0c`.
- License: **CC BY 3.0**, explicitly printed on physical page 17. Author attribution, title, DOI and license URL are retained. See <https://creativecommons.org/licenses/by/3.0/>. No endorsement is implied. The chapter's license is not assumed to override any separately credited third-party rights.

The embedded PDF title is merely `0005811984.INDD`; the verified bibliographic title comes from the visible first page and publisher. PDF creation/modification dates on 8 June 2024 are not substituted for publication dates. Original bytes remain unchanged. Extracted formatting and chunk boundaries differ from the original; source medical statements have not been rewritten or corrected.

## Extraction quality review

The initial Docling run used two pages per extraction batch, at most 30 pages, a 10 MiB source cap, an 8 MiB extraction-artifact cap, a five-minute timeout and a best-effort 3 GiB RSS guard. The **30-page cap applies only to the experimental runner**; the legacy HTTP parser/schema and production/default chunker remain unchanged.

Initial measured extraction: **34.10 seconds**, **1,743,048 KiB peak RSS** (about 1.66 GiB), 22 pages, 223 blocks: 35 headings, 141 text blocks, 44 list items and three tables. Later experiment runs measure extraction independently; use their reports rather than treating the first timing as universal.

All physical pages have extracted content; no block has an out-of-range or inverted page range. The review found five cross-page blocks, 77 blocks without heading context and 23 blocks containing control characters. Maximum observed heading depth is one: numbering alone does not establish a reconstructed section tree.

The implementation agent compared rendered original pages containing candidate passages and the license, plus a two-column reference page. This is source-fidelity review, not independent human or clinical validation. Findings:

- Tables 1 and 2 on page 2 retain six and three data rows, respectively; Table 3 on page 7 retains nine system rows. Headers, threshold values and unit text are present.
- Superscript GFR units are flattened. The visible word “severe” in Table 1 decodes as “deVere” in extracted text. This discrepancy is recorded, not silently corrected.
- Tables 1 and 2 inherit the preceding diabetes subheading, which does not accurately describe their scope. Some captions are separate text blocks. Caption/footnote relationships are not structurally certified.
- Roman-number subheadings such as chronic tubulointerstitial nephritis are sometimes ordinary text and inherit another section's heading.
- Running chapter-title/DOI headers remain in ordinary text. These are duplicate-detection candidates, not automatically deleted.
- The paragraph on pages 9–10 about GLP-1 therapies is **691 tokens including heading context**. The unchanged baseline correctly rejects it instead of truncating it. One-page extraction was also checked for these pages; the page-10 continuation alone is 539 tokens and does not solve the issue.
- Other page/batch boundaries leave paragraph fragments, for example pages 4–5 and 14–15. No missing text, medical qualifiers or table cells were guessed or reconstructed.
- Page 18's two-column reference content is in left-column/right-column order in the sample inspected, but numbered list labels 1–8 and 10–14 are absent from list-item text. Numeric-label detection is therefore not evidence that the reference contents are missing.
- Figures are omitted as pictures; captions are retained without explicit figure-content links. There is no cross-page table in this source, so table reconstruction is not evaluated.

Potential **source-level** problems also remain for qualified review: stage-related function percentages; broad medication-avoidance wording on page 7; eplerenone appearing in both steroidal and nonsteroidal categories on page 8; and the printed “12 to 5 hours” CCPD duration on page 14. No clinical corrections were inferred, and the ambiguous CCPD number is excluded from candidate questions. Retrieval success is not evidence that these source claims are correct or current.

See `extraction-audit.json`, `pdf-metadata.json` and `native-passage-check.json`. Native whitespace-only matches can fail because of Markdown tables, apostrophes, dashes, discretionary hyphens and font encoding. All scored passages additionally have exact Docling character spans and rendered-page review; no missing native match was repaired by generating medical text.

## Candidate evaluation set and manual review

`../corpus/intechopen-1175051-candidates-v1.json` contains **22 candidate passages and 24 questions**, split evenly between development and held-out questions. Relevant passage IDs are disjoint between splits. Questions cover CKD staging tables, proteinuria/albumin physiology, TIN mechanisms, medication cautions, animal-study scope, RRT modalities, adult-qualified CAPD figures, peritonitis prevention and quality-of-life conditions. Two questions need multiple passages.

All 22 quoted passages have unique exact/whitespace-equivalent matches within source blocks on their stated physical pages. `verified-passages.json` records canonical block IDs and original character offsets. Tables are judged as complete extracted tables, retaining headers/rows/units. The implementation agent checked rendered source pages before scoring.

**Independent manual judgment review remains pending.** `manual-review.md` provides checkboxes, source quotations, page numbers and blank reviewer decisions; `candidate-review.json` records agent checks without pretending a human approved them. Alternative relevant passages are not exhaustively annotated. These are preliminary candidate-judgment scores, not a validated medical benchmark or clinical accuracy estimate.

## Frozen comparison

Recipes in `../recipes/intechopen-1175051-frozen-v1.json` were fixed before development retrieval and used unchanged for held-out evaluation. They use 480-token children, 2,000-token parents, 70-token overlap and the same pinned local BGE identity; semantic threshold is 0.65. This is a first comparison, not an exhaustive tuning exercise.

The comparison runs the unchanged `structure-bge-v1` baseline and v2 fixed, recursive, hierarchical and semantic modes. Baseline and v2 hierarchical/semantic reject the oversized paragraph; their scores are **unavailable**, not zero. Expected configuration failures are retained and no partial index is scored.

Two additional explicitly versioned **experimental-v3** recipes support exact recursive slicing of oversized prose for hierarchical and semantic modes. They preserve canonical source character offsets and warn on every partial source block. They do not split oversized tables or create missing medical context. The v2 recipe and production default remain unchanged. These variants permit an exploratory comparison without concealing the baseline's inability to ingest this raw extraction.

Read `comparison.md` for the metric tables and `comparison.json` for machine-readable results. Raw development/held-out JSON reports retain per-question rankings. Metrics include Recall/Precision/MRR/nDCG at 1/3/5/10, union passage coverage, reviewed qualifier containment, extracted-span consistency, source-character coverage, intact extracted tables, chunk/vector counts, measured storage, inference time, cache hits, retrieval latency and memory.

Per-recipe memory is sampled with a shared persistent CPU model; extraction peak RSS is measured separately. Timings include run-local embedding-cache reuse; new embedded text counts and cache hits distinguish work performed. Raw float32 storage is an estimate and differs from measured SQLite JSON cache size. Span consistency and intact-table metrics compare against extracted text, not flawless PDF layout or clinical claim support.

## Reproduce locally

With the original `1175051.pdf` at repository root and cached models:

```bash
pnpm knowledge:experiment \
  --corpus docs/knowledge/phase-2.5/corpus/intechopen-1175051-candidates-v1.json \
  --recipes docs/knowledge/phase-2.5/recipes/intechopen-1175051-frozen-v1.json \
  --output .bean-knowledge/evaluation/intechopen-1175051/reproduce-development

pnpm knowledge:experiment \
  --corpus docs/knowledge/phase-2.5/corpus/intechopen-1175051-candidates-v1.json \
  --recipes docs/knowledge/phase-2.5/recipes/intechopen-1175051-frozen-v1.json \
  --stage held-out \
  --output .bean-knowledge/evaluation/intechopen-1175051/reproduce-heldout

node --experimental-strip-types scripts/knowledge/compare-runs.ts \
  --development .bean-knowledge/evaluation/intechopen-1175051/reproduce-development \
  --held-out .bean-knowledge/evaluation/intechopen-1175051/reproduce-heldout \
  --corpus docs/knowledge/phase-2.5/corpus/intechopen-1175051-candidates-v1.json \
  --output /tmp/intechopen-comparison
```

Each successful run writes a local `inspector.html` alongside the original PDF copy, extracted blocks, chunks, cache and reports. Strategy labels and configuration failures are visible in the inspector. Source metadata carries attribution and rights information. No paid API or cloud service is used.

The production recommendation remains **retain the existing default**. One chapter and candidate judgments do not justify promotion. Phase 2.5 still needs independent judgment review, broader authorized documents and missing layout/clinical categories; Phase 3 remains out of scope.

## Additional context limitation

The separate post-run `context-audit.md` / `context-audit.json` checks six exact source-span context candidates, including GLP-1 uncertainty and eligibility statements in the oversized paragraph, PTF uncertainty, adult-qualified CAPD figures and PD involvement caveats. All four scored recipes retain five of six selected contexts together in a child and six of six in a parent. **Every recipe separates the natural-product benefit discussion from the later toxicity/safe-use caution across child chunks.** Complete source-character retention and 100% containment of the original question passages do not imply complete medical context in standalone retrieved children.

This audit was performed after the frozen retrieval runs, did not change the development/held-out judgments and did not tune recipes. The cross-paragraph relationship is a review candidate, not a clinically validated dependency. Parent co-location is not evidence that child-only retrieval supplies the warning. No Phase 3 retrieval/agent changes were made.

## Final verification and artifact footprint

The complete JavaScript regression suite passed **348 tests**, with 43 optional/live tests skipped. Knowledge regressions passed 39 tests with two optional tests skipped. Typechecking and linting passed. A local headless Chrome check exercised original-PDF links, extracted-block comparison, filtering and neighbor navigation.

The measured runs took about 137 seconds (development) and 139 seconds (held-out), including extraction and real CPU inference. Peak BGE RSS was about 1.04 GiB; extraction peaked below 1.7 GiB. Per-process peaks are not simultaneous machine consumption or textbook capacity guarantees.

The inspector was refreshed after scoring to avoid repeating complete ranking reports inside every chunk's metadata. It now occupies about 3.26 MiB, and each complete run directory including reports is about 13.2 MiB. `inspector-refresh.json` records the before/after bytes and actual directory measurements. The raw benchmark's original timing/RSS/storage-at-generation measurements are retained as historical measurements; they were not replaced with estimated optimized values. Numeric retrieval results and chunks did not change.
