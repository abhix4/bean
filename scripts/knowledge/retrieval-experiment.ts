/** Small-corpus end-to-end experiment. Never opens production databases or cloud bindings. */
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  statSync,
  existsSync,
  readdirSync,
} from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { DatabaseSync } from 'node:sqlite';
import { corpusSchema } from '../../packages/knowledge/src/experiment-types.ts';
import { LocalBge } from './bge.ts';
import { experimentLimits } from './experiment-limits.ts';
import { pythonRunner, localDefaults } from './local.ts';
import { writeInspector } from './inspector.ts';
import { chunkDocument, chunkerVersion } from '../../packages/knowledge/src/chunking.ts';
import {
  canonicalBlocks,
  experimentChunks,
  defaultRecipe,
  recipeId,
  validateRecipe,
  type Recipe,
  type ExperimentChunk,
} from '../../packages/knowledge/src/recipes.ts';
import {
  verifyPassages,
  passageCoverage,
  scoreChunks,
  type VerifiedPassage,
} from '../../packages/knowledge/src/passages.ts';
import { capacityReport } from '../../packages/knowledge/src/capacity.ts';
import { localModelIdentity } from '../../packages/knowledge/src/embeddings.ts';
import { type Extraction, type Block } from '../../packages/knowledge/src/types.ts';
const { values } = parseArgs({
  options: {
    corpus: { type: 'string' },
    output: { type: 'string' },
    python: { type: 'string', default: 'services/document-parser/.venv/bin/python' },
    stage: { type: 'string', default: 'smoke' },
    recipe: { type: 'string' },
    recipes: { type: 'string' },
    'allow-model-downloads': { type: 'boolean', default: false },
    'batch-pages': { type: 'string', default: '2' },
  },
});
if (!values.corpus || !values.output)
  throw new Error('--corpus corpus.json --output fresh-directory required');
const stage = values.stage!;
if (!['smoke', 'development', 'held-out'].includes(stage))
  throw new Error('INVALID_STAGE');
if (values.recipe && values.recipes) throw new Error('USE_RECIPE_OR_RECIPES');
if (stage === 'held-out' && !values.recipe && !values.recipes)
  throw new Error('HELD_OUT_REQUIRES_FROZEN_RECIPE');
const requestedRecipes: Recipe[] | undefined = values.recipes
  ? JSON.parse(readFileSync(values.recipes, 'utf8'))
  : values.recipe
    ? [JSON.parse(readFileSync(values.recipe, 'utf8'))]
    : undefined;
if (requestedRecipes) {
  if (
    !Array.isArray(requestedRecipes) ||
    !requestedRecipes.length ||
    requestedRecipes.length > 12
  )
    throw new Error('INVALID_RECIPE_LIST');
  for (const recipe of requestedRecipes) validateRecipe(recipe);
  const fingerprints = await Promise.all(requestedRecipes.map(recipeId));
  if (new Set(fingerprints).size !== fingerprints.length)
    throw new Error('DUPLICATE_EXPERIMENT_RECIPES');
}
process.env.HF_HOME = resolve('.bean-knowledge/model-cache');
const root = resolve(values.output),
  corpusPath = resolve(values.corpus),
  rawCorpus = readFileSync(corpusPath, 'utf8');
const corpus = corpusSchema.parse(JSON.parse(rawCorpus));
if (
  new Set(corpus.sources.map((s) => s.id)).size !== corpus.sources.length ||
  new Set(corpus.passages.map((p) => p.id)).size !== corpus.passages.length ||
  new Set(corpus.questions.map((q) => q.id)).size !== corpus.questions.length
)
  throw new Error('DUPLICATE_CORPUS_IDS');
for (const q of corpus.questions)
  for (const r of q.relevant)
    if (!corpus.passages.some((p) => p.id === r.passageId))
      throw new Error('UNKNOWN_JUDGMENT');
for (const passage of corpus.passages)
  if (!corpus.sources.some((s) => s.id === passage.source))
    throw new Error('UNKNOWN_PASSAGE_SOURCE');
const developmentPassages = new Set(
  corpus.questions
    .filter((q) => q.split === 'development')
    .flatMap((q) => q.relevant.map((r) => r.passageId)),
);
if (
  !corpus.questions.some((q) => q.split === 'development') ||
  !corpus.questions.some((q) => q.split === 'held-out')
)
  throw new Error('BOTH_EVALUATION_SPLITS_REQUIRED');
for (const question of corpus.questions) {
  if (
    new Set(question.relevant.map((r) => r.passageId)).size !== question.relevant.length
  )
    throw new Error('DUPLICATE_QUESTION_JUDGMENTS');
  if (
    question.split === 'held-out' &&
    question.relevant.some((r) => developmentPassages.has(r.passageId))
  )
    throw new Error('PASSAGE_LEAKAGE_BETWEEN_SPLITS');
}
const batchPages = Number(values['batch-pages']);
if (!Number.isInteger(batchPages) || batchPages < 1 || batchPages > 5)
  throw new Error('INVALID_BATCH_PAGES');
if (existsSync(join(root, 'run.json'))) throw new Error('EXPERIMENT_OUTPUT_EXISTS');
mkdirSync(root, { recursive: true });
const digest = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
writeFileSync(
  join(root, 'run.json'),
  JSON.stringify(
    {
      state: 'running',
      stage,
      corpusHash: digest(rawCorpus),
      corpusVersion: corpus.version,
      embeddingIdentity: localModelIdentity,
      batchPages,
      startedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
  { flag: 'wx' },
);
let backend: LocalBge | undefined;
const db = new DatabaseSync(join(root, 'embeddings.sqlite'));
db.exec('CREATE TABLE IF NOT EXISTS vectors(key TEXT PRIMARY KEY,body TEXT NOT NULL);');
const documents: {
  id: string;
  pdf: string;
  metadata: unknown;
  blocks: Block[];
  extraction: Extraction;
  verified: VerifiedPassage[];
  metrics: unknown;
}[] = [];
const started = performance.now();
try {
  for (const source of corpus.sources) {
    const file = resolve(dirname(corpusPath), source.file);
    if (statSync(file).size > experimentLimits.maxBytes)
      throw new Error('SMALL_CORPUS_PDF_LIMIT');
    if (digest(readFileSync(file)) !== source.sha256)
      throw new Error(`SOURCE_CHECKSUM_MISMATCH:${source.id}`);
    const dir = join(root, source.id);
    mkdirSync(dir, { recursive: true });
    await pythonRunner(
      [
        '-m',
        'app.extract',
        file,
        dir,
        '--batch-pages',
        String(batchPages),
        '--max-pages',
        String(experimentLimits.maxPages),
        '--max-bytes',
        String(experimentLimits.maxBytes),
        ...(values['allow-model-downloads'] ? [] : ['--offline']),
      ],
      {
        ...localDefaults,
        python: resolve(values.python!),
        offline: !values['allow-model-downloads'],
        maxRssMiB: experimentLimits.maxRssMiB,
        timeoutMs: experimentLimits.timeoutMs,
      },
      () => false,
    );
    const artifact = join(dir, 'document.json');
    if (statSync(artifact).size > experimentLimits.maxArtifactBytes)
      throw new Error('EXTRACTION_ARTIFACT_LIMIT');
    const extraction: Extraction = JSON.parse(readFileSync(artifact, 'utf8'));
    if (extraction.sourceSha256 !== source.sha256 || extraction.blocks.length > 2000)
      throw new Error('EXTRACTION_PROVENANCE_MISMATCH');
    const blocks: Block[] = [];
    for await (const block of canonicalBlocks([extraction])) blocks.push(block);
    const verified = verifyPassages(corpus.passages, blocks, source.id);
    copyFileSync(file, join(root, `${source.id}.pdf`));
    documents.push({
      id: source.id,
      pdf: `${source.id}.pdf`,
      metadata: source.metadata,
      blocks,
      extraction: { ...extraction, blocks },
      verified,
      metrics: JSON.parse(readFileSync(join(dir, 'metrics.json'), 'utf8')),
    });
  }
  const passages = documents.flatMap((d) => d.verified);
  if (passages.length !== corpus.passages.length)
    throw new Error('UNVERIFIED_SOURCE_PASSAGES');
  backend = new LocalBge(values.python!, values['allow-model-downloads']);
  await backend.ready;
  let cacheHits = 0;
  const embed = async (texts: string[]) => {
    const rows: number[][] = [];
    for (let offset = 0; offset < texts.length; offset += 8) {
      const group = texts.slice(offset, offset + 8),
        pending = group.filter(
          (t) =>
            !db
              .prepare('SELECT key FROM vectors WHERE key=?')
              .get(digest(`${localModelIdentity}:${t}`)),
        );
      if (pending.length) {
        const vectors = await backend!.embed(pending);
        pending.forEach((t, i) =>
          db
            .prepare('INSERT OR IGNORE INTO vectors VALUES(?,?)')
            .run(digest(`${localModelIdentity}:${t}`), JSON.stringify(vectors[i])),
        );
      }
      cacheHits += group.length - pending.length;
      for (const text of group)
        rows.push(
          JSON.parse(
            (
              db
                .prepare('SELECT body FROM vectors WHERE key=?')
                .get(digest(`${localModelIdentity}:${text}`)) as { body: string }
            ).body,
          ),
        );
    }
    return rows;
  };
  const recipes: (Recipe | 'baseline')[] = requestedRecipes
    ? ['baseline', ...requestedRecipes]
    : stage === 'development'
      ? [
          'baseline',
          ...[128, 256, 384, 480].map((childTokens) => ({
            ...defaultRecipe,
            strategy: 'fixed' as const,
            childTokens,
            overlapTokens: 32,
          })),
          ...[128, 256, 384, 480].map((childTokens) => ({
            ...defaultRecipe,
            strategy: 'recursive' as const,
            childTokens,
            overlapTokens: 32,
          })),
        ]
      : [
          'baseline',
          defaultRecipe,
          { ...defaultRecipe, strategy: 'fixed' },
          { ...defaultRecipe, strategy: 'recursive' },
        ];
  const results: Record<string, unknown>[] = [],
    allInspectorChunks: ExperimentChunk[] = [];
  for (const recipe of recipes) {
    const begin = performance.now(),
      embeddingBefore = backend.embeddingMs,
      textsBefore = backend.embeddedTexts,
      cacheBefore = cacheHits;
    backend.beginStage();
    let sampledNodePeakRssBytes = process.memoryUsage().rss;
    const memorySampler = setInterval(
      () =>
        (sampledNodePeakRssBytes = Math.max(
          sampledNodePeakRssBytes,
          process.memoryUsage().rss,
        )),
      100,
    );
    const fingerprint =
      recipe === 'baseline'
        ? digest(`${chunkerVersion}:whole-document:${localModelIdentity}`)
        : await recipeId(recipe);
    if (recipe !== 'baseline' && recipe.embeddingIdentity !== localModelIdentity)
      throw new Error('RECIPE_MODEL_MISMATCH');
    try {
      const chunks: ExperimentChunk[] = [];
      for (const doc of documents) {
        if (recipe === 'baseline') {
          for (const c of await chunkDocument(doc.extraction, doc.id))
            chunks.push({
              ...c,
              recipeId: fingerprint,
              warnings: doc.extraction.warnings,
              sourceSpans: c.blockIds.map((id) => {
                const b = doc.blocks.find((b) => b.id === id)!;
                return {
                  sourceBlock: id,
                  pageStart: b.pageStart,
                  pageEnd: b.pageEnd,
                  start: 0,
                  end: b.text.length,
                };
              }),
            });
        } else
          for await (const c of experimentChunks([doc.extraction], doc.id, recipe, {
            identity: localModelIdentity,
            async embed(text) {
              return (await embed([text]))[0];
            },
          })) {
            if (chunks.length >= 2000) throw new Error('SMALL_CORPUS_CHUNK_LIMIT');
            chunks.push(c);
          }
      }
      if (chunks.length > 2000) throw new Error('SMALL_CORPUS_CHUNK_LIMIT');
      const children = chunks.filter((c) => c.kind === 'child'),
        vectors = await embed(children.map((c) => c.retrievalText));
      const questions = corpus.questions.filter(
        (q) => q.split === (stage === 'held-out' ? 'held-out' : 'development'),
      );
      if (!questions.length) throw new Error('EMPTY_EVALUATION_SPLIT');
      const scores: {
        questionId: string;
        retrievalMs: number;
        metrics: ({ k: number } & ReturnType<typeof scoreChunks>)[];
        top: { chunkId: string; score: number; passageIds: string[] }[];
      }[] = [];
      for (const q of questions) {
        const query = (await embed([q.query]))[0],
          retrievalStart = performance.now();
        const ranked = children
          .map((c, i) => ({
            chunk: c,
            score: vectors[i].reduce((s, v, j) => s + v * query[j], 0),
          }))
          .sort((a, b) => b.score - a.score || a.chunk.id.localeCompare(b.chunk.id));
        const retrievalMs = performance.now() - retrievalStart;
        const relevant = q.relevant.map((r) => ({
          passage: passages.find((p) => p.id === r.passageId)!,
          relevance: r.relevance,
        }));
        scores.push({
          questionId: q.id,
          retrievalMs,
          metrics: [1, 3, 5, 10].map((k) => ({
            k,
            ...scoreChunks(
              ranked.map((r) => r.chunk),
              relevant,
              k,
              children,
            ),
          })),
          top: ranked.slice(0, 10).map((r) => ({
            chunkId: r.chunk.id,
            score: r.score,
            passageIds: passages
              .filter((p) => passageCoverage(r.chunk, p) >= 1)
              .map((p) => p.id),
          })),
        });
      }
      let validSpans = 0,
        totalSpans = 0;
      for (const c of children)
        for (const span of c.sourceSpans) {
          totalSpans++;
          const block = documents
            .flatMap((d) => d.blocks)
            .find((b) => b.id === span.sourceBlock);
          if (
            block &&
            span.pageStart === block.pageStart &&
            span.pageEnd === block.pageEnd &&
            span.end <= block.text.length &&
            span.start >= 0 &&
            span.end > span.start &&
            c.content.includes(block.text.slice(span.start, span.end))
          )
            validSpans++;
        }
      const judgedIds = new Set(
        questions.flatMap((q) => q.relevant.map((r) => r.passageId)),
      );
      const qualifiers = passages.filter((p) => p.qualifier && judgedIds.has(p.id));
      const report = {
        fingerprint,
        status: 'scored',
        sampledNodePeakRssBytes: Math.max(
          sampledNodePeakRssBytes,
          process.memoryUsage().rss,
        ),
        sampledModelPeakRssBytes: backend.stagePeakRssBytes,
        newEmbeddedTexts: backend.embeddedTexts - textsBefore,
        cacheHits: cacheHits - cacheBefore,
        recipe:
          recipe === 'baseline'
            ? {
                version: chunkerVersion,
                scope: 'whole-document',
                childTokens: 480,
                parentTokens: 2000,
                overlapTokens: 70,
              }
            : recipe,
        split: stage === 'held-out' ? 'held-out' : 'development',
        questions: scores,
        aggregate: [1, 3, 5, 10].map((k, index) => ({
          k,
          ...Object.fromEntries(
            ['recall', 'precision', 'mrr', 'ndcg', 'spanCoverageRecall'].map((key) => [
              key,
              scores.reduce((n, s) => n + s.metrics[index][key as 'recall'], 0) /
                scores.length,
            ]),
          ),
        })),
        qualifierPassageContainment: qualifiers.length
          ? qualifiers.filter((p) => children.some((c) => passageCoverage(c, p) >= 1))
              .length / qualifiers.length
          : null,
        citationSpanAccuracy: totalSpans ? validSpans / totalSpans : null,
        capacity: capacityReport(
          documents.flatMap((d) => d.blocks),
          chunks,
        ),
        embeddingMs: backend.embeddingMs - embeddingBefore,
        elapsedMs: performance.now() - begin,
      };
      writeFileSync(join(root, `${fingerprint}.chunks.json`), JSON.stringify(chunks));
      results.push(report);
      allInspectorChunks.push(...chunks);
    } catch (error) {
      const code = error instanceof Error ? error.message : String(error);
      if (
        ![
          'SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT',
          'SMALL_CORPUS_CHUNK_LIMIT',
          'HEADING_EXCEEDS_TOKEN_BUDGET',
        ].includes(code)
      )
        throw error;
      const failure = {
        fingerprint,
        recipe:
          recipe === 'baseline'
            ? { version: chunkerVersion, scope: 'whole-document' }
            : recipe,
        status: 'failed',
        sampledNodePeakRssBytes: Math.max(
          sampledNodePeakRssBytes,
          process.memoryUsage().rss,
        ),
        sampledModelPeakRssBytes: backend.stagePeakRssBytes,
        newEmbeddedTexts: backend.embeddedTexts - textsBefore,
        cacheHits: cacheHits - cacheBefore,
        error: code,
        retrievalResults: null,
        embeddingMs: backend.embeddingMs - embeddingBefore,
        elapsedMs: performance.now() - begin,
      };
      results.push(failure);
      writeFileSync(
        join(root, `${fingerprint}.failure.json`),
        JSON.stringify(failure, null, 2),
      );
    } finally {
      clearInterval(memorySampler);
    }
  }
  writeInspector(root, documents, allInspectorChunks, results);
  const directoryBytes = (directory: string): number =>
    readdirSync(directory, { withFileTypes: true }).reduce(
      (n, e) =>
        n +
        (e.isDirectory()
          ? directoryBytes(join(directory, e.name))
          : statSync(join(directory, e.name)).size),
      0,
    );
  const report = {
    state: 'complete',
    measuredArtifactBytesBeforeReport: directoryBytes(root),
    measuredEmbeddingCacheBytes: statSync(join(root, 'embeddings.sqlite')).size,
    corpusVersion: corpus.version,
    corpusHash: digest(rawCorpus),
    stage,
    experimentalLimits: experimentLimits,
    clinicalValidation: false,
    configurationFailures: results.filter((r) => r.status === 'failed').length,
    embeddingIdentity: localModelIdentity,
    modelLoadMs: backend.loadMs,
    embeddingMs: backend.embeddingMs,
    embeddingCacheHits: cacheHits,
    modelPeakRssBytes: backend.peakRssBytes,
    nodePeakRssBytes: process.resourceUsage().maxRSS * 1024,
    elapsedMs: performance.now() - started,
    extraction: documents.map((d) => ({ source: d.id, metrics: d.metrics })),
    results,
    limitations: [
      'Small developer-reviewed corpus; no clinical validation',
      'Relevance requires whole verified passage containment; spanCoverageRecall also reports union across top K',
      'nDCG ideal is computed from available chunks for each recipe; also inspect absolute recall',
      'Qualifier containment measures supplied reviewed passages only',
      'Citation accuracy checks extracted source spans, not PDF layout or clinical claim support',
      'Exact cosine retrieval; no reranking; all strategies use identical raw-query embeddings',
      'RSS peaks are per process, not simultaneous machine consumption',
      'Per-recipe RSS is sampled, includes the shared persistent model and may miss transient peaks',
      'Recipe inference times reflect run-local cache reuse; newEmbeddedTexts and cacheHits identify work actually performed',
    ],
  };
  writeFileSync(join(root, 'report.json'), JSON.stringify(report, null, 2));
  writeFileSync(
    join(root, 'report.md'),
    `# Local BGE retrieval experiment\n\nDeveloper-reviewed; not clinical validation.\n\n\`\`\`json\n${JSON.stringify(report, null, 2)}\n\`\`\`\n`,
  );
  writeFileSync(
    join(root, 'run.json'),
    JSON.stringify({ state: 'complete', corpusHash: digest(rawCorpus) }, null, 2),
  );
  console.log(
    JSON.stringify({ output: root, state: 'complete', experiments: results.length }),
  );
} catch (error) {
  writeFileSync(
    join(root, 'run.json'),
    JSON.stringify({ state: 'failed', stage, corpusHash: digest(rawCorpus) }, null, 2),
  );
  writeFileSync(
    join(root, 'failure.json'),
    JSON.stringify(
      {
        state: 'failed',
        error: error instanceof Error ? error.message : String(error),
        retrievalResults: null,
        clinicalValidation: false,
      },
      null,
      2,
    ),
  );
  throw error;
} finally {
  backend?.close();
  db.close();
}
