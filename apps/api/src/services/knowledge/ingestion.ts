import {
  defaultRecipe,
  experimentChunks,
  type ExperimentChunk,
} from '../../../../../packages/knowledge/src/recipes';
import {
  chunkDocument,
  chunkerVersion,
} from '../../../../../packages/knowledge/src/chunking';
import {
  embedBatches,
  EmbeddingError,
} from '../../../../../packages/knowledge/src/embeddings';
import { sha256 } from '../../../../../packages/knowledge/src/hash';
import {
  extractionSchema,
  type Extraction,
  type KnowledgeChunk,
} from '../../../../../packages/knowledge/src/types';
import { AppError } from '../../utils/errors';

import type { KnowledgeStorage, VersionRow } from './storage-types';

export function knowledgeIngestion(
  { db, bucket, embeddings, vectors }: KnowledgeStorage,
  version: (id: string) => Promise<VersionRow>,
) {
  const baseKey = (v: { document_id: string; id: string }) => `${v.document_id}/${v.id}`;
  const requireDraft = (v: VersionRow) => {
    if (['ready', 'retired', 'archived'].includes(v.state))
      throw new AppError(
        409,
        'IMMUTABLE_VERSION',
        'Register a new version to change published or retired content.',
      );
  };
  return {
    async ingest(id: string, raw: Extraction, options: { splitLongText?: boolean } = {}) {
      const v = await version(id);
      requireDraft(v);
      const extraction = extractionSchema.parse(raw);
      if (extraction.sourceSha256 !== v.checksum)
        throw new AppError(
          409,
          'SOURCE_HASH_MISMATCH',
          'Extraction does not belong to the uploaded source.',
        );
      const extractionHash = await sha256(JSON.stringify(extraction));
      if (v.extraction_hash && v.extraction_hash !== extractionHash)
        throw new AppError(
          409,
          'EXTRACTION_CHANGED',
          'Extraction is immutable after ingestion starts; register a new source version.',
        );
      if (v.embedding_model && v.embedding_model !== embeddings.identity)
        throw new AppError(
          409,
          'EMBEDDING_MODEL_CHANGED',
          'Use a separate index and reindex migration for a new embedding model.',
        );
      if (['indexing', 'review_required'].includes(v.state))
        return { state: v.state, idempotent: true };
      const jobId = crypto.randomUUID(),
        now = new Date().toISOString();
      const [claimed] = await db.batch([
        db
          .prepare(
            `UPDATE knowledge_document_versions
          SET state='embedding',extraction_hash=?,embedding_model=?,ingestion_token=?,updated_at=?
          WHERE id=? AND state IN ('uploaded','failed')
            AND (extraction_hash IS NULL OR extraction_hash=?)
            AND (embedding_model IS NULL OR embedding_model=?)`,
          )
          .bind(
            extractionHash,
            embeddings.identity,
            jobId,
            now,
            id,
            extractionHash,
            embeddings.identity,
          ),
        db
          .prepare(
            `INSERT INTO knowledge_ingestion_jobs (id,document_version_id,state,created_at,updated_at)
          SELECT ?,id,'embedding',?,? FROM knowledge_document_versions
          WHERE id=? AND state='embedding' AND ingestion_token=?`,
          )
          .bind(jobId, now, now, id, jobId),
      ]);
      if (!claimed.meta.changes)
        throw new AppError(
          409,
          'INGESTION_IN_PROGRESS',
          'This version already has an ingestion in progress.',
        );
      try {
        const warnings = [...extraction.warnings];
        const splitChunks: ExperimentChunk[] = [];
        let chunks: KnowledgeChunk[];
        try {
          chunks = await chunkDocument(extraction, id);
        } catch (error) {
          if (
            !options.splitLongText ||
            !(error instanceof Error) ||
            error.message !== 'SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT'
          )
            throw error;
          for await (const chunk of experimentChunks([extraction], id, defaultRecipe)) {
            splitChunks.push(chunk);
            if (splitChunks.length > 200) break;
          }
          chunks = splitChunks.map((chunk) => ({
            ...chunk,
            blockIds: [...new Set(chunk.sourceSpans.map((span) => span.sourceBlock))],
          }));
          warnings.push('SPLIT_SOURCE_BLOCK_REVIEW_CONTEXT');
        }
        if (chunks.length > 200)
          throw new AppError(
            413,
            'PHASE1_CHUNK_LIMIT',
            'Phase 1 supports up to 200 chunks; split the source or use Phase 2 ingestion.',
          );
        const key = baseKey(v);
        await bucket.put(
          `knowledge/extracted/${key}/document.json`,
          JSON.stringify(extraction),
          { httpMetadata: { contentType: 'application/json' } },
        );
        await bucket.put(
          `knowledge/extracted/${key}/document.md`,
          extraction.blocks.map((b) => b.text).join('\n\n'),
          { httpMetadata: { contentType: 'text/markdown' } },
        );
        // Parents precede children. Retry updates deterministic rows instead of creating duplicates.
        for (let i = 0; i < chunks.length; i += 20) {
          await db.batch(
            chunks
              .slice(i, i + 20)
              .map((c) =>
                db
                  .prepare(
                    "INSERT INTO knowledge_chunks (id,document_version_id,parent_chunk_id,kind,content,retrieval_text,heading_path,page_start,page_end,printed_page_label,block_ids,content_hash,token_count,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,?) ON CONFLICT(id) DO NOTHING",
                  )
                  .bind(
                    c.id,
                    id,
                    c.parentChunkId,
                    c.kind,
                    c.content,
                    c.retrievalText,
                    JSON.stringify(c.headingPath),
                    c.pageStart,
                    c.pageEnd,
                    c.printedPageLabel ?? null,
                    JSON.stringify(c.blockIds),
                    c.contentHash,
                    c.tokenCount,
                    now,
                    now,
                  ),
              ),
          );
        }
        // Insert all chunk/topic pairs in one statement for this version.
        await db
          .prepare(
            `INSERT OR IGNORE INTO knowledge_chunk_topics(chunk_id,topic_id)
          SELECT c.id,t.value FROM knowledge_chunks c
          JOIN knowledge_document_versions v ON v.id=c.document_version_id
          JOIN json_each(v.metadata_json,'$.topics') t
          WHERE v.id=? AND v.ingestion_token=? AND v.state='embedding'`,
          )
          .bind(id, jobId)
          .run();
        const children = chunks.filter((c) => c.kind === 'child');
        const values = await embedBatches(
          embeddings,
          children.map((c) => c.retrievalText),
        );
        await vectors.upsert(children.map((c, i) => ({ id: c.id, values: values[i] })));
        const manifestKey = `knowledge/manifests/${key}/manifest.json`;
        await bucket.put(
          manifestKey,
          JSON.stringify({
            schemaVersion: 1,
            versionId: id,
            checksum: v.checksum,
            extractionHash,
            chunkerVersion: splitChunks.length ? defaultRecipe.version : chunkerVersion,
            ...(splitChunks.length
              ? {
                  recipeId: splitChunks[0].recipeId,
                  sourceSpans: splitChunks.map(({ id, sourceSpans }) => ({
                    id,
                    sourceSpans,
                  })),
                }
              : {}),
            embeddingModel: embeddings.identity,
            dimensions: embeddings.dimensions,
            chunkIds: chunks.map((c) => c.id),
            vectorIds: children.map((c) => c.id),
            warnings,
            indexedAt: now,
          }),
        );
        await bucket.put(
          `knowledge/validation/${key}/report.json`,
          JSON.stringify({
            sourceHashVerified: true,
            pageProvenanceChecked: true,
            clinicalReview: 'required',
            warnings,
          }),
        );
        await db.batch([
          db
            .prepare(
              "UPDATE knowledge_document_versions SET state='indexing',chunk_count=?,manifest_key=?,updated_at=? WHERE id=? AND state='embedding' AND ingestion_token=?",
            )
            .bind(chunks.length, manifestKey, new Date().toISOString(), id, jobId),
          db
            .prepare(
              "UPDATE knowledge_ingestion_jobs SET state='indexing',updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='indexing' AND ingestion_token=?)",
            )
            .bind(new Date().toISOString(), jobId, id, jobId),
          db
            .prepare(
              "INSERT INTO knowledge_ingestion_events (id,job_id,stage,created_at) VALUES (?,?,'indexing',?)",
            )
            .bind(crypto.randomUUID(), jobId, new Date().toISOString()),
        ]);
        const current = await db
          .prepare('SELECT ingestion_token FROM knowledge_document_versions WHERE id=?')
          .bind(id)
          .first<{ ingestion_token: string | null }>();
        if (current?.ingestion_token !== jobId)
          throw new AppError(
            409,
            'INGESTION_SUPERSEDED',
            'A newer attempt owns this ingestion.',
          );
        return {
          state: 'indexing',
          jobId,
          chunks: chunks.length,
          vectors: children.length,
          warnings,
        };
      } catch (error) {
        const code =
          error instanceof EmbeddingError
            ? error.code
            : error instanceof AppError
              ? error.code
              : error instanceof Error &&
                  error.message === 'SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT'
                ? error.message
                : 'KNOWLEDGE_INGESTION_FAILED';
        await db.batch([
          db
            .prepare(
              "UPDATE knowledge_document_versions SET state='failed',updated_at=? WHERE id=? AND state='embedding' AND ingestion_token=?",
            )
            .bind(new Date().toISOString(), id, jobId),
          db
            .prepare(
              "UPDATE knowledge_ingestion_jobs SET state='failed',error_code=?,updated_at=? WHERE id=?",
            )
            .bind(code, new Date().toISOString(), jobId),
          db
            .prepare(
              "INSERT INTO knowledge_ingestion_events (id,job_id,stage,code,created_at) VALUES (?,?,'failed',?,?)",
            )
            .bind(crypto.randomUUID(), jobId, code, new Date().toISOString()),
        ]);
        console.error(
          JSON.stringify({
            event: 'knowledge_ingestion_failed',
            referenceId: jobId,
            code,
          }),
        );
        const permanent =
          code === 'SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT' ||
          (error instanceof EmbeddingError && !error.retryable);
        throw new AppError(
          permanent ? 422 : 503,
          code,
          permanent
            ? 'Extraction or embedding configuration requires correction. Register a new version before ingesting changed extraction.'
            : 'Knowledge ingestion failed. Retry this version with the same extraction.',
          jobId,
        );
      }
    },
    async verify(id: string) {
      const v = await version(id);
      if (v.state !== 'indexing' || v.embedding_model !== embeddings.identity)
        throw new AppError(
          409,
          'NOT_INDEXING',
          'This version is not awaiting index verification.',
        );
      const rows = (
        await db
          .prepare(
            "SELECT id FROM knowledge_chunks WHERE document_version_id=? AND kind='child'",
          )
          .bind(id)
          .all<{ id: string }>()
      ).results;
      if (!rows.length) throw new AppError(409, 'NO_CHUNKS', 'No indexed passages.');
      const present = new Set<string>();
      for (let i = 0; i < rows.length; i += 20)
        for (const key of await vectors.present(rows.slice(i, i + 20).map((r) => r.id)))
          present.add(key);
      if (rows.some((r) => !present.has(r.id)))
        return { state: 'indexing', verified: present.size, expected: rows.length };
      const [verified] = await db.batch([
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='review_required',updated_at=? WHERE id=? AND state='indexing'",
          )
          .bind(new Date().toISOString(), id),
        db
          .prepare(
            "UPDATE knowledge_ingestion_jobs SET state='review_required',updated_at=? WHERE document_version_id=? AND state='indexing' AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='review_required')",
          )
          .bind(new Date().toISOString(), id, id),
      ]);
      if (!verified.meta.changes)
        throw new AppError(
          409,
          'NOT_INDEXING',
          'This version is no longer awaiting verification.',
        );
      return { state: 'review_required', verified: present.size, expected: rows.length };
    },
    async retry(id: string) {
      await version(id);
      const now = new Date().toISOString(),
        expired = new Date(Date.now() - 5 * 60000).toISOString();
      const [reset] = await db.batch([
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='failed',ingestion_token=NULL,updated_at=? WHERE id=? AND (state='failed' OR (state='embedding' AND updated_at<?))",
          )
          .bind(now, id, expired),
        db
          .prepare(
            "UPDATE knowledge_ingestion_jobs SET state='failed',error_code='ADMIN_RETRY',updated_at=? WHERE document_version_id=? AND state='embedding' AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='failed' AND ingestion_token IS NULL)",
          )
          .bind(now, id, id),
      ]);
      if (!reset.meta.changes)
        throw new AppError(
          409,
          'RETRY_NOT_READY',
          'Only failed attempts or indexing requests interrupted for at least five minutes can be retried.',
        );
      return {
        state: 'failed',
        next: 'Resubmit the identical extraction through /ingest.',
      };
    },
  };
}
