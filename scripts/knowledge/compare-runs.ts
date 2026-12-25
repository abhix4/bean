/** Summarize frozen development/held-out runs without changing recipes or ground truth. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { parseArgs } from 'node:util';
import {
  canonicalBlocks,
  type ExperimentChunk,
} from '../../packages/knowledge/src/recipes.ts';
import type { Extraction } from '../../packages/knowledge/src/types.ts';
import { corpusSchema } from '../../packages/knowledge/src/experiment-types.ts';
interface Result {
  fingerprint: string;
  status?: string;
  recipe: { version: string; strategy?: string };
  error?: string;
  aggregate?: {
    k: number;
    recall: number;
    precision: number;
    mrr: number;
    ndcg: number;
    spanCoverageRecall: number;
  }[];
  capacity?: {
    parents: number;
    children: number;
    averageChildTokens: number;
    maxChildTokens: number;
    estimated: { float32VectorBytes: number };
  };
  questions?: { retrievalMs: number }[];
  qualifierPassageContainment?: number;
  citationSpanAccuracy?: number;
  embeddingMs: number;
  elapsedMs: number;
  newEmbeddedTexts?: number;
  cacheHits?: number;
  sampledNodePeakRssBytes?: number;
  sampledModelPeakRssBytes?: number;
}
interface Report {
  corpusHash: string;
  corpusVersion: string;
  embeddingIdentity: string;
  stage: string;
  results: Result[];
  modelPeakRssBytes: number;
  nodePeakRssBytes: number;
  elapsedMs: number;
  embeddingMs: number;
  measuredArtifactBytesBeforeReport: number;
  measuredEmbeddingCacheBytes: number;
  extraction: { source: string; metrics: unknown }[];
}
const { values } = parseArgs({
  options: {
    development: { type: 'string' },
    'held-out': { type: 'string' },
    corpus: { type: 'string' },
    output: { type: 'string' },
  },
});
if (!values.development || !values['held-out'] || !values.corpus || !values.output)
  throw new Error('--development DIR --held-out DIR --corpus JSON --output DIR required');
const corpus = corpusSchema.parse(JSON.parse(readFileSync(values.corpus, 'utf8')));
const dev: Report = JSON.parse(
    readFileSync(join(values.development, 'report.json'), 'utf8'),
  ),
  held: Report = JSON.parse(
    readFileSync(join(values['held-out'], 'report.json'), 'utf8'),
  );
if (
  dev.corpusHash !== held.corpusHash ||
  dev.embeddingIdentity !== held.embeddingIdentity ||
  dev.results.map((r) => r.fingerprint).join() !==
    held.results.map((r) => r.fingerprint).join() ||
  dev.stage === 'held-out' ||
  held.stage !== 'held-out'
)
  throw new Error('INCOMPARABLE_RUNS');
const percentile = (values: number[], fraction: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length
    ? sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)]
    : null;
};
const rows = [];
for (const [split, directory, report] of [
  ['development', values.development, dev],
  ['held-out', values['held-out'], held],
] as const) {
  const originals = [];
  for (const source of corpus.sources) {
    const extraction: Extraction = JSON.parse(
      readFileSync(join(directory, source.id, 'document.json'), 'utf8'),
    );
    for await (const block of canonicalBlocks([extraction]))
      originals.push({ source: source.id, block });
  }
  for (const result of report.results) {
    if (result.error) {
      rows.push({
        split,
        name: `${result.recipe.strategy || 'baseline'} ${result.recipe.version}`,
        status: 'failed',
        error: result.error,
        metrics: null,
      });
      continue;
    }
    const chunks: ExperimentChunk[] = JSON.parse(
        readFileSync(join(directory, `${result.fingerprint}.chunks.json`), 'utf8'),
      ),
      children = chunks.filter((c) => c.kind === 'child');
    let coveredCharacters = 0,
      totalCharacters = 0,
      completeBlocks = 0;
    for (const { source, block } of originals) {
      const spans = children
        .filter((c) => c.documentVersionId === source)
        .flatMap((c) => c.sourceSpans)
        .filter((s) => s.sourceBlock === block.id)
        .sort((a, b) => a.start - b.start);
      let end = 0,
        covered = 0;
      for (const span of spans)
        if (span.end > end) {
          covered += span.end - Math.max(end, span.start);
          end = span.end;
        }
      totalCharacters += block.text.length;
      coveredCharacters += covered;
      if (covered === block.text.length) completeBlocks++;
    }
    const tables = originals.filter((o) => o.block.kind === 'table');
    rows.push({
      split,
      name: `${result.recipe.strategy || 'baseline'} ${result.recipe.version}`,
      status: 'scored',
      metrics: result.aggregate,
      qualifierContainment: result.qualifierPassageContainment,
      extractedSpanConsistency: result.citationSpanAccuracy,
      sourceCharacterCoverage: totalCharacters
        ? coveredCharacters / totalCharacters
        : null,
      fullyCoveredBlocks: completeBlocks,
      totalSourceBlocks: originals.length,
      intactExtractedTables: tables.filter((o) =>
        children.some(
          (c) => c.documentVersionId === o.source && c.content.includes(o.block.text),
        ),
      ).length,
      totalExtractedTables: tables.length,
      parents: result.capacity!.parents,
      children: result.capacity!.children,
      estimatedFloat32VectorBytes: result.capacity!.estimated.float32VectorBytes,
      meanChildTokens: result.capacity!.averageChildTokens,
      maxChildTokens: result.capacity!.maxChildTokens,
      retrievalP50Ms: percentile(
        result.questions!.map((q) => q.retrievalMs),
        0.5,
      ),
      retrievalP95Ms: percentile(
        result.questions!.map((q) => q.retrievalMs),
        0.95,
      ),
      embeddingMs: result.embeddingMs,
      newEmbeddedTexts: result.newEmbeddedTexts,
      cacheHits: result.cacheHits,
      elapsedMs: result.elapsedMs,
      sampledNodePeakRssBytes: result.sampledNodePeakRssBytes,
      sampledModelPeakRssBytes: result.sampledModelPeakRssBytes,
    });
  }
}
const summary = {
  sourceTitle: corpus.sources[0].metadata.title,
  sourceUrl: corpus.sources[0].metadata.sourceUrl,
  doi: corpus.sources[0].metadata.doi,
  license: corpus.sources[0].metadata.license,
  corpusVersion: corpus.version,
  corpusHash: dev.corpusHash,
  embeddingIdentity: dev.embeddingIdentity,
  candidateJudgments: true,
  humanReviewPending: true,
  clinicalValidation: false,
  runs: {
    development: {
      elapsedMs: dev.elapsedMs,
      embeddingMs: dev.embeddingMs,
      artifactBytes: dev.measuredArtifactBytesBeforeReport,
      embeddingCacheBytes: dev.measuredEmbeddingCacheBytes,
      modelPeakRssBytes: dev.modelPeakRssBytes,
      nodePeakRssBytes: dev.nodePeakRssBytes,
      extraction: dev.extraction,
    },
    heldOut: {
      elapsedMs: held.elapsedMs,
      embeddingMs: held.embeddingMs,
      artifactBytes: held.measuredArtifactBytesBeforeReport,
      embeddingCacheBytes: held.measuredEmbeddingCacheBytes,
      modelPeakRssBytes: held.modelPeakRssBytes,
      nodePeakRssBytes: held.nodePeakRssBytes,
      extraction: held.extraction,
    },
  },
  rows,
  recommendation:
    'Retain the production structure-bge-v1 default. It rejects this raw extraction safely. Review oversized source segmentation and candidate judgments before any promotion. The v3 variants are experimental and not clinician validated.',
  limitations: [
    'One chapter and 24 candidate questions; no independent human adjudication',
    'Scores measure containment of chosen source passages, not clinical correctness',
    'Alternative relevant passages have not been exhaustively judged; precision is judged precision',
    'Source character coverage and intact tables refer to extracted text, not complete PDF layout/footnote reconstruction',
    'nDCG ideal is recipe-specific; compare absolute recall and span union coverage',
    'BGE inference timings include cache reuse and query embeddings; inspect newEmbeddedTexts and cacheHits',
    'Per-recipe memory is sampled with a shared persistent CPU model, not isolated cold-process peaks',
    'No strategy, threshold, overlap or size was tuned using held-out scores',
  ],
};
const out = resolve(values.output);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'comparison.json'), JSON.stringify(summary, null, 2));
const pct = (v: number | undefined | null) =>
  v === undefined || v === null ? '—' : `${(100 * v).toFixed(1)}%`;
let md = `# IntechOpen 1175051: exploratory local BGE comparison\n\n${summary.sourceTitle}. DOI ${summary.doi}. CC BY 3.0; attribution in corpus metadata.\n\n24 candidate questions: 12 development, 12 held-out. Source spans are verified; independent human review remains pending. These results measure source retrieval and preservation, not clinical accuracy.\n\n`;
for (const split of ['development', 'held-out']) {
  md += `## ${split}\n\n| Strategy | R@1 | R@3 | R@5 | R@10 | P@5 | MRR@10 | nDCG@10 | Union R@10 | Qualifier containment |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n`;
  for (const row of rows.filter((r) => r.split === split)) {
    if (row.status === 'failed') {
      md += `| ${row.name} | Failed: oversized atomic block | — | — | — | — | — | — | — | — |\n`;
      continue;
    }
    const m = row.metrics!;
    md += `| ${row.name} | ${pct(m[0].recall)} | ${pct(m[1].recall)} | ${pct(m[2].recall)} | ${pct(m[3].recall)} | ${pct(m[2].precision)} | ${m[3].mrr.toFixed(3)} | ${m[3].ndcg.toFixed(3)} | ${pct(m[3].spanCoverageRecall)} | ${pct(row.qualifierContainment)} |\n`;
  }
  md +=
    '\n| Strategy | Parents / children | Raw float32 vector bytes (estimate) | Intact extracted tables | Extracted span consistency | Source character coverage | BGE inference ms | New embedded texts / cache hits | Retrieval p50 / p95 ms | Sampled Node / BGE RSS MiB |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n';
  for (const row of rows.filter((r) => r.split === split && r.status === 'scored'))
    md += `| ${row.name} | ${row.parents} / ${row.children} | ${row.estimatedFloat32VectorBytes} | ${row.intactExtractedTables}/${row.totalExtractedTables} | ${pct(row.extractedSpanConsistency)} | ${pct(row.sourceCharacterCoverage)} | ${row.embeddingMs!.toFixed(1)} | ${row.newEmbeddedTexts} / ${row.cacheHits} | ${row.retrievalP50Ms?.toFixed(2)} / ${row.retrievalP95Ms?.toFixed(2)} | ${((row.sampledNodePeakRssBytes || 0) / 1024 ** 2).toFixed(1)} / ${((row.sampledModelPeakRssBytes || 0) / 1024 ** 2).toFixed(1)} |\n`;
  md += '\n';
}
md +=
  `## Interpretation\n\n${summary.recommendation}\n\nThe unchanged baseline and v2 hierarchical/semantic recipes reject the 691-token cross-page prose block. Their scores are unavailable, rather than zero. V3 explicitly permits exact recursive slices of oversized prose, retains source offsets and flags every split for review; it does not split tables.\n\n` +
  summary.limitations.map((s) => `- ${s}`).join('\n') +
  '\n';
writeFileSync(join(out, 'comparison.md'), md);
console.log(JSON.stringify({ output: out, rows: rows.length }));
