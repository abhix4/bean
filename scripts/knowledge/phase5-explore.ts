/** Local development smoke check; no ingestion, publication, sync or generation. */
import { readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { LocalBge } from './bge.ts';
import { fuseRanks } from '../../packages/knowledge/src/retrieval.ts';
import type { ExperimentChunk } from '../../packages/knowledge/src/recipes.ts';

const path =
  '.bean-knowledge/evaluation/intechopen-1175051/development/69543069205dad323694cad8322daa5d7feef6660eeaf53b08ba18624074209d.chunks.json';
const chunks = (JSON.parse(readFileSync(path, 'utf8')) as ExperimentChunk[]).filter(
  (c) => c.kind === 'child',
);
const db = new DatabaseSync(':memory:');
db.exec('CREATE VIRTUAL TABLE fts USING fts5(id UNINDEXED,text)');
for (const chunk of chunks)
  db.prepare('INSERT INTO fts VALUES(?,?)').run(chunk.id, chunk.retrievalText);
const model = new LocalBge('services/document-parser/.venv/bin/python');
try {
  const vectors: number[][] = [];
  for (let i = 0; i < chunks.length; i += 8)
    vectors.push(
      ...(await model.embed(chunks.slice(i, i + 8).map((c) => c.retrievalText))),
    );
  const results = [];
  for (const query of [
    'kidney function',
    'eGFR',
    'urine albumin',
    'kidney medications',
  ]) {
    const [vector] = await model.embed([query]);
    const dense = chunks
      .map((c, i) => ({
        id: c.id,
        score: vectors[i].reduce((sum, value, j) => sum + value * vector[j], 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
    const terms = query
      .split(' ')
      .map((term) => `"${term}"`)
      .join(' OR ');
    const keyword = db
      .prepare('SELECT id FROM fts WHERE fts MATCH ? ORDER BY bm25(fts),id LIMIT 50')
      .all(terms) as { id: string }[];
    results.push({
      query,
      topMatches: fuseRanks([dense, keyword])
        .slice(0, 5)
        .map((hit) => {
          const c = chunks.find((c) => c.id === hit.id)!;
          return {
            chunkId: c.id,
            documentVersionId: c.documentVersionId,
            pageStart: c.pageStart,
            pageEnd: c.pageEnd,
            blockIds: c.blockIds,
            contentHash: c.contentHash,
          };
        }),
    });
  }
  writeFileSync(
    'docs/knowledge/phase-5-exploration.json',
    JSON.stringify(
      {
        scope:
          'Existing authorized development artifacts; in-memory hybrid candidate retrieval only, not the published Worker integration or clinical validation',
        corpusPath: path,
        embeddingIdentity: model.identity,
        chunkCount: chunks.length,
        medicalValidation: false,
        independentSources: 1,
        pilotMinimumSources: 2,
        pilotExpectedResult: 'insufficient',
        results,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    JSON.stringify({
      queries: results.length,
      chunks: chunks.length,
      clinicalValidation: false,
    }),
  );
} finally {
  model.close();
  db.close();
}
