/** Frozen development-only comparison. Never reads held-out reports. */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import {
  defaultRecipe,
  experimentChunks,
  recipeId,
  type ExperimentChunk,
} from '../../packages/knowledge/src/recipes.ts';
import {
  scoreChunks,
  type VerifiedPassage,
} from '../../packages/knowledge/src/passages.ts';
import { fuseRanks } from '../../packages/knowledge/src/retrieval.ts';
import { LocalBge } from './bge.ts';
const output = 'docs/knowledge/phase-3';
mkdirSync(output, { recursive: true });
const dataset = JSON.parse(
  readFileSync(
    'docs/knowledge/phase-2.5/corpus/intechopen-1175051-candidates-v1.json',
    'utf8',
  ),
);
const extraction = JSON.parse(
  readFileSync(
    '.bean-knowledge/evaluation/intechopen-1175051/measured-development/intechopen-1175051/document.json',
    'utf8',
  ),
);
const passages: VerifiedPassage[] = JSON.parse(
  readFileSync(
    'docs/knowledge/phase-2.5/intechopen-1175051/verified-passages.json',
    'utf8',
  ),
).passages;
const allChunks: ExperimentChunk[] = [];
for await (const c of experimentChunks([extraction], 'intechopen-1175051', defaultRecipe))
  allChunks.push(c);
const chunks = allChunks.filter((c) => c.kind === 'child');
const db = new DatabaseSync(':memory:');
db.exec('CREATE VIRTUAL TABLE fts USING fts5(id UNINDEXED,kind UNINDEXED,text)');
for (const c of allChunks)
  db.prepare('INSERT INTO fts(id,kind,text) VALUES(?,?,?)').run(
    c.id,
    c.kind,
    c.retrievalText,
  );
const model = new LocalBge('services/document-parser/.venv/bin/python');
try {
  const vectors: number[][] = [];
  for (let i = 0; i < chunks.length; i += 8)
    vectors.push(
      ...(await model.embed(chunks.slice(i, i + 8).map((c) => c.retrievalText))),
    );
  const runs: {
    questionId: string;
    modes: Record<
      string,
      { ranking: string[]; metrics: ({ k: number } & ReturnType<typeof scoreChunks>)[] }
    >;
  }[] = [];
  for (const q of dataset.questions.filter(
    (q: { split: string }) => q.split === 'development',
  )) {
    const [v] = await model.embed([q.query ?? q.question]);
    const vector = chunks
      .map((c, i) => ({
        id: c.id,
        score: v.reduce((s, x, j) => s + x * vectors[i][j], 0),
      }))
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .slice(0, 50);
    const terms = (q.query ?? q.question)
      .match(/[\p{L}\p{N}]+/gu)
      .slice(0, 32)
      .map((t: string) => '"' + t + '"')
      .join(' OR ');
    const keyword = db
      .prepare(
        "SELECT id,bm25(fts) AS score FROM fts WHERE fts MATCH ? AND kind='child' ORDER BY bm25(fts),id LIMIT 50",
      )
      .all(terms) as { id: string; score: number }[];
    const modes = {
      vector: fuseRanks([vector]),
      keyword: fuseRanks([keyword]),
      hybrid: fuseRanks([vector, keyword]),
    };
    const relevant = q.relevant.map((j: { passageId: string; relevance: number }) => ({
      passage: passages.find((p) => p.id === j.passageId)!,
      relevance: j.relevance,
    }));
    runs.push({
      questionId: q.id,
      modes: Object.fromEntries(
        Object.entries(modes).map(([mode, hits]) => [
          mode,
          {
            ranking: hits.map((h) => h.id),
            metrics: [1, 3, 5, 10].map((k) => ({
              k,
              ...scoreChunks(
                hits.map((h) => chunks.find((c) => c.id === h.id)!),
                relevant,
                k,
                chunks,
              ),
            })),
          },
        ]),
      ),
    });
  }
  const aggregate = Object.fromEntries(
    ['vector', 'keyword', 'hybrid'].map((mode) => [
      mode,
      [1, 3, 5, 10].map((k, i) => ({
        k,
        ...Object.fromEntries(
          ['recall', 'precision', 'mrr', 'ndcg'].map((metric) => [
            metric,
            runs.reduce(
              (sum, r) =>
                sum +
                (r.modes[mode].metrics[i] as unknown as Record<string, number>)[metric],
              0,
            ) / runs.length,
          ]),
        ),
      })),
    ]),
  );
  const report = {
    datasetVersion: dataset.version,
    extractionSha256: createHash('sha256')
      .update(JSON.stringify(extraction))
      .digest('hex'),
    sourceSha256: extraction.sourceSha256,
    split: 'development',
    exploratory: true,
    clinicalValidation: false,
    independentJudgmentReview: false,
    recipe: defaultRecipe,
    recipeId: await recipeId(defaultRecipe),
    candidateLimit: 50,
    rrfK: 60,
    rerank: 'none',
    parentExpansion: false,
    questions: runs.length,
    chunks: chunks.length,
    indexedParents: allChunks.length - chunks.length,
    aggregate,
    runs,
    limitations: [
      'One chapter; incomplete candidate judgments',
      'No held-out evaluation or tuning',
      'Raw child retrieval comparison; parent context separately integration-tested',
      'SQLite FTS5 BM25; D1 FTS5 behavior separately integration-tested',
    ],
  };
  writeFileSync(output + '/benchmark.json', JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify({ questions: runs.length, chunks: chunks.length, aggregate }, null, 2),
  );
} finally {
  model.close();
  db.close();
}
