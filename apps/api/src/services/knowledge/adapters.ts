import {
  cloudModel,
  cloudModelIdentity,
  embeddingDimensions,
  EmbeddingError,
  localModelIdentity,
  type EmbeddingProvider,
} from '../../../../../packages/knowledge/src/embeddings';
import { AppError } from '../../utils/errors';

export interface VectorStore {
  upsert(vectors: { id: string; values: number[] }[]): Promise<void>;
  present(ids: string[]): Promise<string[]>;
  query(values: number[], topK: number): Promise<{ id: string; score: number }[]>;
  remove?(ids: string[]): Promise<void>;
}
export interface KnowledgeEnvironment {
  KNOWLEDGE_STUDIO_ORIGINS?: string;
  KNOWLEDGE_DB?: D1Database;
  KNOWLEDGE_BUCKET?: R2Bucket;
  KNOWLEDGE_VECTORS?: Vectorize;
  AI?: Ai;
  KNOWLEDGE_ADMIN_UIDS?: string;
  KNOWLEDGE_LOCAL_MODE?: string;
  KNOWLEDGE_PARSER_URL?: string;
  KNOWLEDGE_PARSER_TOKEN?: string;
  KNOWLEDGE_CLOUD_SYNC_ENABLED?: string;
}
export function knowledgeAdapters(
  env: KnowledgeEnvironment,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
) {
  if (!env.KNOWLEDGE_DB || !env.KNOWLEDGE_BUCKET)
    throw new AppError(
      503,
      'KNOWLEDGE_NOT_CONFIGURED',
      'Configure the dedicated knowledge database and bucket.',
    );
  const db = env.KNOWLEDGE_DB;
  let embeddings: EmbeddingProvider;
  let vectors: VectorStore;
  if (env.KNOWLEDGE_LOCAL_MODE === 'true') {
    const url = new URL(env.KNOWLEDGE_PARSER_URL || 'http://127.0.0.1:8791');
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !['127.0.0.1', 'localhost'].includes(url.hostname) ||
      url.username ||
      url.password
    )
      throw new AppError(
        503,
        'KNOWLEDGE_LOCAL_CONFIG',
        'Local embeddings require a loopback parser URL and token.',
      );
    embeddings = {
      identity: localModelIdentity,
      dimensions: embeddingDimensions,
      async embed(texts) {
        if (!env.KNOWLEDGE_PARSER_TOKEN)
          throw new AppError(
            503,
            'KNOWLEDGE_LOCAL_CONFIG',
            'Configure KNOWLEDGE_PARSER_TOKEN to match the local parser before searching or embedding documents.',
          );
        const response = await fetch(new URL('/embed', url), {
          method: 'POST',
          redirect: 'manual',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.KNOWLEDGE_PARSER_TOKEN}`,
          },
          body: JSON.stringify({ texts }),
          signal: AbortSignal.any([
            AbortSignal.timeout(options.timeoutMs ?? 120000),
            ...(options.signal ? [options.signal] : []),
          ]),
        });
        if (!response.ok)
          throw new EmbeddingError(
            'LOCAL_EMBEDDING_UNAVAILABLE',
            response.status === 429 || response.status >= 500,
          );
        return ((await response.json()) as { data: number[][] }).data;
      },
    };
    vectors = {
      async remove(ids) {
        if (!ids.length) return;
        await db
          .prepare(
            'DELETE FROM knowledge_dev_vectors WHERE id IN (SELECT value FROM json_each(?))',
          )
          .bind(JSON.stringify(ids))
          .run();
      },
      async upsert(rows) {
        for (let i = 0; i < rows.length; i += 30)
          await db.batch(
            rows
              .slice(i, i + 30)
              .map((r) =>
                db
                  .prepare(
                    'INSERT INTO knowledge_dev_vectors (id,values_json) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET values_json=excluded.values_json',
                  )
                  .bind(r.id, JSON.stringify(r.values)),
              ),
          );
      },
      async present(ids) {
        if (!ids.length) return [];
        const { results } = await db
          .prepare(
            'SELECT id FROM knowledge_dev_vectors WHERE id IN (SELECT value FROM json_each(?))',
          )
          .bind(JSON.stringify(ids))
          .all<{ id: string }>();
        return results.map((row) => row.id);
      },
      async query(values, topK) {
        const rows = await db
          .prepare(
            `SELECT d.id,d.values_json FROM knowledge_dev_vectors d
              JOIN knowledge_chunks c ON d.id=c.id
              JOIN knowledge_document_versions v ON v.id=c.document_version_id
              WHERE c.kind='child' AND c.status='active' AND v.state='ready' AND v.embedding_model=?
              LIMIT 1001`,
          )
          .bind(localModelIdentity)
          .all<{ id: string; values_json: string }>();
        if (rows.results.length > 1000)
          throw new AppError(
            413,
            'LOCAL_INDEX_LIMIT',
            'Use Vectorize for larger collections.',
          );
        return rows.results
          .map((r) => ({
            id: r.id,
            score: (JSON.parse(r.values_json) as number[]).reduce(
              (sum, v, i) => sum + v * values[i],
              0,
            ),
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, topK);
      },
    };
  } else {
    if (!env.AI || !env.KNOWLEDGE_VECTORS)
      throw new AppError(
        503,
        'KNOWLEDGE_AI_NOT_CONFIGURED',
        'Configure Workers AI and Vectorize.',
      );
    const ai = env.AI,
      index = env.KNOWLEDGE_VECTORS;
    embeddings = {
      identity: cloudModelIdentity,
      dimensions: embeddingDimensions,
      async embed(texts) {
        const result = await ai.run(cloudModel, { text: texts, pooling: 'cls' });
        return (result as { data: number[][] }).data;
      },
    };
    vectors = {
      async remove(ids) {
        await index.deleteByIds(ids);
      },
      async upsert(rows) {
        const info = await index.describe();
        if (info.dimensions !== embeddingDimensions)
          throw new EmbeddingError('INDEX_DIMENSION_MISMATCH', false);
        for (let i = 0; i < rows.length; i += 100)
          await index.upsert(rows.slice(i, i + 100));
      },
      async present(ids) {
        return (await index.getByIds(ids)).map((v) => v.id);
      },
      async query(values, topK) {
        return (
          await index.query(values, { topK, returnMetadata: 'none', returnValues: false })
        ).matches.map((m) => ({ id: m.id, score: m.score }));
      },
    };
  }
  return { db, bucket: env.KNOWLEDGE_BUCKET, embeddings, vectors };
}
