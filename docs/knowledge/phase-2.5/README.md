> Phase 2.5 is now concluded as an exploratory engineering milestone. The user-selected provisional default for new development ingestion is Hierarchical experimental-v3. See [Phase 3 engineering acceptance](../phase-3.md) for the frozen recipe, implementation, benchmark limits and rollback. Historical results below remain unchanged; medical evaluation and independent clinical validation remain incomplete.

# Phase 2.5: local retrieval experiments

Phase 2.5 remains **incomplete pending independent judgment review and broader medical retrieval evaluation**. A user-supplied 22-page CC BY 3.0 chapter now supports the first exploratory medical comparison; see [1175051 source review, candidate questions and results](intechopen-1175051/README.md). The end-to-end pipeline has run with real Docling extraction and pinned BGE CPU embeddings on an explicitly synthetic software fixture. No synthetic score is evidence of medical retrieval quality or clinical accuracy. No production chunker, published citation, authentication/publication policy or synchronization default has changed.

## Existing chunker audit

`packages/knowledge/src/chunking.ts` retains `structure-bge-v1`: default parents 2,000 tokens, children 480, overlap 70. Token counts include headings and BGE special tokens. Parents group atomic blocks by heading and token budget. Children overlap whole blocks, so actual overlap can be smaller or zero. Oversized atomic blocks, including tables, fail without truncation. Page ranges, heading paths, block IDs and content hashes remain attached.

Medical qualifiers survive within an atomic block; the baseline does not enforce links between recommendations and exceptions in separate blocks. Parser block kinds are text, heading, table and list. There are no explicit caption, footnote, table-cell or bounding-box relationships. These limitations prevent claims of table reconstruction or clinical completeness.

The existing local ingestion pipeline chunks extraction batches separately, includes batch ordinal in chunk identities, carries leading heading context, and flags possible cross-batch table continuity. It remains unchanged for indexed documents. Experiments use a separate stream, storage directory and recipe identity.

## Environment and offline behavior

The Python 3.11 environment is restored at `services/document-parser/.venv`. `python-environment.txt` records installed versions. Recreate with:

```bash
UV_CACHE_DIR=/tmp/bean-uv-cache uv venv --python 3.11 services/document-parser/.venv
UV_CACHE_DIR=/tmp/bean-uv-cache uv pip install \
  --python services/document-parser/.venv/bin/python \
  -r docs/knowledge/phase-2.5/python-environment.txt --torch-backend cpu
```

The BGE identity is `local:BAAI/bge-base-en-v1.5:a5beb1e3e68b9ab74eb54cfd186867f64f240e1a:cls:l2:v1`. The worker verifies CLS pooling and normalizes vectors. It rejects inputs over 512 actual tokens before encoding. One persistent CPU process uses two threads and batches of at most eight texts (inference microbatches of two). Requests have a five-minute timeout and a best-effort Linux 3 GiB RSS guard. The restored sentence-transformers release changed the pooling API; the worker supports both property formats while enforcing the same pooling identity.

Model cache: `.bean-knowledge/model-cache`. Extraction and embedding run sequentially. Offline is the default, including Python socket blocking. A first setup run may pass `--allow-model-downloads` to download open-source weights; it does not upload documents. No paid API, Cloudflare provisioning, deployment or automatic synchronization occurs.

## Actual medical corpus status

The already approved source is NIDDK's **How well are your kidneys working? Explaining Your Kidney Test Results**, NIH 12-6220, revised February 2012. Its existing metadata is reused. The [original PDF](https://www.niddk.nih.gov/-/media/Files/Health-Information/Health-Professionals/Kidney-Disease/ExplainingKidneyTestResults_EN.pdf) was readable through web text lookup. Direct downloads failed DNS resolution for both official www and apex hostnames, including after escalation. PDF screenshot retrieval also failed. No PDF was reconstructed from web text.

[NIDDK's reuse policy](https://www.niddk.nih.gov/copyright) permits most educational text with attribution but excludes protected third-party material and unauthorized logo use. Original source copies remain local for review; the corpus does not claim endorsement or rights to restricted graphics.

`corpus/niddk-template.json` contains 12 source-text-reviewed passage candidates and 13 questions: six development, seven held-out. Relevant passage IDs are disjoint between splits. Questions include abbreviations, numerical statements, patient wording, qualifiers and a multi-passage question. Review was performed against the available source transcript by the implementation agent, not a clinician or an independent human reviewer. **The NIDDK template is not yet an extraction-verified dataset.** Its deliberately invalid checksum/file placeholders prevent accidental scoring. The separate IntechOpen chapter now has an exploratory candidate-judgment comparison.

To unblock this corpus, provide the actual original three-page PDF (or a readable local path to it). Then:

```bash
pnpm knowledge:corpus --file /path/to/ExplainingKidneyTestResults_EN.pdf \
  --output /tmp/niddk-corpus.json
pnpm knowledge:experiment --corpus /tmp/niddk-corpus.json \
  --output /tmp/niddk-smoke
```

The preparation command binds exact original bytes to a SHA-256 checksum. The runner verifies each source checksum, extracts via the existing Docling parser, and requires a unique whitespace-equivalent exact passage match on its stated page. Multi-page blocks and ambiguous matches are rejected for judgment verification. Missing/changed typography or segmentation requires source review and a new dataset version, never guessed replacement text. Preparing the manifest alone does not verify passages.

For broader acceptance, additional authorized material is needed for AKI, glomerular diseases including membranous nephropathy, proteinuria, medication contraindications/dosage conditions, electrolyte disorders, and graded guideline recommendations. Supply originals or clearly licensed sources plus permission/attribution details. Representative scanned, multicolumn and table-heavy documents with cross-page sections are also needed. No textbook reuse rights are assumed; no bulk textbook ingestion is performed.

## Recipes and distinct strategies

Production `structure-bge-v1` remains the default. `experimental-v1` remains addressable. `experimental-v2` introduces independently implemented fixed and recursive windows; `experimental-v3` explicitly permits exact recursive slices of oversized prose in hierarchical/semantic modes, with review warnings; changing version, strategy, child/parent/overlap budgets, normalization, semantic threshold or embedding identity changes the fingerprint.

- **Fixed v2:** exact character slices bounded by actual tokenizer counts, spanning adjacent source blocks in bounded section/parent groups. Children use regular token-budget windows and token-budget suffix overlap. Every slice maps back to original block offsets.
- **Recursive v2:** shares provenance, parent staging and overlap machinery with fixed, but prefers paragraph separators, then sentence separators, newline and whitespace before falling back to a bounded character slice. It produces different child boundaries on sufficiently long prose.
- **Structure and hierarchical:** currently share the existing whole-block parent/child grouping implementation. They are separate recipe labels, not independently validated algorithms.
- **Semantic and hybrid:** currently share that structure-aware packing plus adjacent-block cosine boundary decisions from the real pinned BGE model. They are not two independently validated semantic algorithms. A matching model identity is mandatory.

All modes respect headings and preserve exact source text. Tables remain atomic; oversized tables fail for manual segmentation. Sections, paragraphs and tables are never reconstructed by guessing across pages. Atomic chunks can still lack an exception in a different source block; lexical signals flag review needs and do not certify medical preservation.

For equivalent ordered extracted text, page ranges and heading paths, experimental chunk boundaries/IDs are independent of extraction batch partitions and parser-local block IDs. Different parser segmentation or headings are not claimed equivalent. A bounded pending parent spans batches; no whole-document materialization is required by the chunking interface. The small-corpus experiment runner intentionally retains bounded extraction/chunk arrays for scoring.

## End-to-end experiments

```bash
# Four-mode development smoke: unchanged baseline, hierarchical v2, fixed v2, recursive v2.
pnpm knowledge:experiment --corpus /tmp/niddk-corpus.json --output /tmp/niddk-smoke

# Screen fixed/recursive child sizes 128/256/384/480, overlap 32, parent 2000.
pnpm knowledge:experiment --corpus /tmp/niddk-corpus.json \
  --output /tmp/niddk-development --stage development

# After development screening, explicitly test selected recipes and freeze a finalist.
pnpm knowledge:experiment --corpus /tmp/niddk-corpus.json \
  --output /tmp/niddk-selected --recipe /path/to/recipe.json

# Held-out evaluation requires an explicit frozen recipe; no automatic tuning.
pnpm knowledge:experiment --corpus /tmp/niddk-corpus.json \
  --output /tmp/niddk-heldout --stage held-out --recipe /path/to/frozen-recipe.json
```

Follow size screening with selected overlap values 0/32/50/70 and parent budgets 1000/1500/2000 through recipe files. The runner avoids a blind full Cartesian sweep. No automatic strategy promotion occurs. Held-out passage labels must not be reused in development questions. Missing rankings, unknown judgments, duplicated IDs, source changes and passage leakage fail explicitly.

The comparison baseline executes the unchanged `structure-bge-v1` algorithm on the whole extracted document; it is labeled `whole-document`. It is not a reproduction of Phase 2's per-batch orchestration. This scope distinction matters when interpreting boundary effects.

Each run extracts, verifies passages, chunks, embeds with a run-local SQLite cache keyed by model identity and exact retrieval text, performs exact cosine retrieval and scores results. All strategies use the same unprefixed query embeddings and retrieval configuration. This follows the existing local retrieval behavior; it is not a comparison of query prompting or reranking. Warm-cache hits and actual inference time are reported separately. Reusing exact embeddings across recipes can reduce later recipe inference time; compare total run cost and cache-hit counts as well as per-recipe values.

Limits: up to five PDFs, 30 pages and 10 MiB each; extraction artifacts 8 MiB; at most 2,000 extracted blocks/source and 2,000 experimental chunks/configuration; parents at most 4,000 tokens. Extraction/model processes have time/RSS guards. These are small-corpus development limits, not textbook capacity claims. RSS supervision is best effort, not an OS memory sandbox. Use fresh output directories; extraction checkpoints remain on disk, but the experiment runner does not yet offer resume orchestration after a failed run.

Outputs: run status, verified extraction artifacts, per-recipe chunk JSON, embedding cache, original PDFs, local inspector, and JSON/Markdown reports. Reported storage separates measured artifact/cache bytes from estimated raw float32 vector requirements. Index, allocator and model-cache overhead are excluded from raw vector estimates. Original PDFs and extraction artifacts can contain protected source material: keep the output local and respect source-specific rights.

## Fair source-span scoring and limitations

Judgments target original source passages and physical pages, not strategy-specific chunk IDs. Verified quotes map to canonical block IDs and exact character intervals. Source identity remains distinct across editions even when bytes match. A relevant retrieval hit must contain the complete verified passage. Duplicate hits cannot increase passage recall. `spanCoverageRecall` additionally measures complete union coverage across top-K chunks, allowing split answers to be distinguished from intact context.

Reports include Recall/Precision/MRR/nDCG at K=1/3/5/10, per-question rankings and retrieval latency, reviewed qualifier-passage containment, extracted citation-span accuracy, token utilization, duplicate candidates, storage, model loading/inference time and separate process RSS peaks. Precision divides by requested K, including missing results. MRR in these per-K tables is truncated at K. nDCG uses the available chunk relevance grades for that recipe's ideal ranking, so inspect absolute recall alongside nDCG; an unanswerable chunking recipe gets zero nDCG. No metric establishes clinical claim support.

Qualifier containment measures only supplied reviewed passages and full passage context; it does not discover every medical exception. Citation accuracy verifies extraction offsets/page metadata against extracted blocks, not PDF layout or medical correctness. Table integrity and medically complete recommendation/footnote relationships still require representative annotated sources and manual review. Per-process peak RSS values are not simultaneous machine consumption. Retrieval latency excludes query embedding; inference timing is separately reported.

## Inspector and estimates

Open `inspector.html` from a completed run. It includes the original local PDF at the selected page, chunk text, corresponding extracted blocks/character spans, headings, token counts, warnings, parent/neighbor links and source metadata. Text filtering covers document/page/recipe/section/warnings. Browser PDF support and local file embedding vary; original-page links remain available. This is a local development artifact, not a production dashboard. Overlap is visible through source intervals and adjacent chunks; there is no polished overlap heatmap.

```bash
pnpm knowledge:ingest estimate --state .bean-knowledge --job JOB_ID
# Optional read-only fit check using an explicit fresh account budget snapshot:
pnpm knowledge:ingest estimate --state .bean-knowledge --job JOB_ID --baseline budget.json
```

Estimates report extracted tokens, parent/child counts, mean/max child tokens, dimensions, source/artifact/vector bytes, exact duplicate-child percentage, sampled duplicate source blocks and existing conservative cloud usage. Without a current supplied account budget, fit is unknown. Budget checking reuses the existing headroom/freshness safeguards without mutating the snapshot or contacting Cloudflare.

Exact duplicates, repeated short content across pages and near-duplicate 3-word-shingle passages are review candidates only. Independent citations and editions are retained. Near-duplicate comparisons are capped at 1,000 source blocks; large-document estimates clearly label the sample. No recommendations are automatically merged or deleted.

## Reproduce software verification

```bash
node scripts/knowledge/software-corpus.mjs /tmp/bean-software-corpus
pnpm knowledge:experiment --corpus /tmp/bean-software-corpus/corpus.json \
  --output /tmp/bean-software-run
BEAN_BGE_TEST=1 pnpm exec vitest run tests/knowledge/bge-live.test.ts
pnpm test:knowledge
```

The checked-in real-BGE software reports are explicitly labeled synthetic and are not medical evidence. They test wiring and resource measurement on two simple pages, with one development and one held-out question. The fixture is too small to select a strategy. The earlier `software-benchmark.*` reports measure only synthetic chunking; they must not be confused with end-to-end results.

Phase 3 remains out of scope. The existing default stays in place until medical evidence justifies a change.
