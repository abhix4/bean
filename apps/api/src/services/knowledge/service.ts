import { retrieve } from './retrieval';
import { type RetrievalOptions } from '../../../../../packages/knowledge/src/retrieval';
import {
  chunkDocument,
  chunkerVersion,
} from '../../../../../packages/knowledge/src/chunking';
import {
  embedBatches,
  EmbeddingError,
  type EmbeddingProvider,
} from '../../../../../packages/knowledge/src/embeddings';
import { sha256 } from '../../../../../packages/knowledge/src/hash';
import {
  extractionSchema,
  registrationSchema,
  initialTopics,
  type Extraction,
  type KnowledgeChunk,
  type KnowledgeSearchResult,
  type Registration,
} from '../../../../../packages/knowledge/src/types';
import type { VectorStore } from './adapters';
import { AppError } from '../../utils/errors';

type VersionRow = {
  id: string;
  document_id: string;
  version: string;
  checksum: string;
  metadata_json: string;
  state: string;
  embedding_model: string | null;
  extraction_hash: string | null;
  chunk_count: number;
  original_key: string;
  manifest_key: string | null;
};
export function knowledgeService(deps: {
  db: D1Database;
  bucket: R2Bucket;
  embeddings: EmbeddingProvider;
  vectors: VectorStore;
}) {
  const { db, bucket, embeddings, vectors } = deps;
  const version = async (id: string) => {
    const row = await db
      .prepare('SELECT * FROM knowledge_document_versions WHERE id=?')
      .bind(id)
      .first<VersionRow>();
    if (!row)
      throw new AppError(
        404,
        'KNOWLEDGE_NOT_FOUND',
        'Knowledge document version not found.',
      );
    return row;
  };
  const baseKey = (v: { document_id: string; id: string }) => `${v.document_id}/${v.id}`;
  const requireDraft = (v: VersionRow) => {
    if (['ready', 'retired', 'archived'].includes(v.state))
      throw new AppError(
        409,
        'IMMUTABLE_VERSION',
        'Register a new version to change published or retired content.',
      );
  };
  const registerSource = async (
    metadata: Registration,
    checksum: string,
    userId: string,
    bytes?: Uint8Array,
  ) => {
    const sourceId = await sha256(metadata.sourceUrl);
    const documentId = await sha256(`${sourceId}:${metadata.title}`);
    const id = await sha256(`${documentId}:${metadata.version}:${checksum}`);
    const conflict = await db
      .prepare(
        'SELECT * FROM knowledge_document_versions WHERE document_id=? AND version=?',
      )
      .bind(documentId, metadata.version)
      .first<VersionRow>();
    if (conflict?.checksum === checksum) return { version: conflict, duplicate: true };
    if (conflict)
      throw new AppError(
        409,
        'VERSION_CONFLICT',
        'Different content already exists for this version.',
      );
    const now = new Date().toISOString();
    const originalKey = bytes
      ? `knowledge/originals/${documentId}/${id}/source.pdf`
      : `knowledge/originals/${checksum}/manifest.json`;
    if (bytes)
      await bucket.put(originalKey, bytes, {
        httpMetadata: { contentType: 'application/pdf' },
      });
    await db.batch([
      db
        .prepare(
          'INSERT INTO knowledge_sources (id,publisher,source_type,source_url,license,license_url,rights_confirmed_by,created_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',
        )
        .bind(
          sourceId,
          metadata.publisher,
          metadata.sourceType,
          metadata.sourceUrl,
          metadata.license,
          metadata.licenseUrl,
          userId,
          now,
        ),
      db
        .prepare(
          'INSERT INTO knowledge_documents (id,source_id,title,created_at) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING',
        )
        .bind(documentId, sourceId, metadata.title, now),
      db
        .prepare(
          "INSERT INTO knowledge_document_versions (id,document_id,version,checksum,original_key,metadata_json,state,created_at,updated_at) VALUES (?,?,?,?,?,?,'uploaded',?,?) ON CONFLICT(id) DO NOTHING",
        )
        .bind(
          id,
          documentId,
          metadata.version,
          checksum,
          originalKey,
          JSON.stringify(metadata),
          now,
          now,
        ),
      ...[...new Set([...initialTopics, ...metadata.topics])].map((t) =>
        db
          .prepare(
            'INSERT INTO knowledge_topics (id,name) VALUES (?,?) ON CONFLICT(id) DO NOTHING',
          )
          .bind(t, t.replaceAll('-', ' ')),
      ),
    ]);
    return { version: await version(id), duplicate: false };
  };
  return {
    version,
    async register(file: File, input: Registration, userId: string) {
      const metadata = registrationSchema.parse(input);
      if (file.size < 5 || file.size > 10 * 1024 * 1024)
        throw new AppError(
          413,
          'KNOWLEDGE_FILE_SIZE',
          'Legacy upload accepts PDFs up to 10 MiB; use local synchronization for large PDFs.',
        );
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-')
        throw new AppError(415, 'KNOWLEDGE_PDF_REQUIRED', 'Upload a PDF document.');
      return registerSource(metadata, await sha256(bytes), userId, bytes);
    },
    async registerStored(checksum: string, input: Registration, userId: string) {
      if (!/^[a-f0-9]{64}$/.test(checksum))
        throw new AppError(
          400,
          'INVALID_CHECKSUM',
          'A SHA-256 source checksum is required.',
        );
      return registerSource(registrationSchema.parse(input), checksum, userId);
    },
    async list(limit: number, offset: number) {
      return (
        await db
          .prepare(
            'SELECT id,document_id,version,state,chunk_count,created_at,updated_at,metadata_json FROM knowledge_document_versions ORDER BY created_at DESC,id LIMIT ? OFFSET ?',
          )
          .bind(limit, offset)
          .all()
      ).results;
    },
    async chunks(id: string, limit: number, offset: number) {
      await version(id);
      return (
        await db
          .prepare(
            'SELECT * FROM knowledge_chunks WHERE document_version_id=? ORDER BY page_start,kind,id LIMIT ? OFFSET ?',
          )
          .bind(id, limit, offset)
          .all()
      ).results;
    },
    async ingest(id: string, raw: Extraction) {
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
      const claimed = await db
        .prepare(
          "UPDATE knowledge_document_versions SET state='embedding',extraction_hash=?,embedding_model=?,ingestion_token=?,updated_at=? WHERE id=? AND state IN ('uploaded','failed') RETURNING id",
        )
        .bind(extractionHash, embeddings.identity, jobId, now, id)
        .first();
      if (!claimed)
        throw new AppError(
          409,
          'INGESTION_IN_PROGRESS',
          'This version already has an ingestion in progress.',
        );
      await db
        .prepare(
          "INSERT INTO knowledge_ingestion_jobs (id,document_version_id,state,created_at,updated_at) VALUES (?,?,'embedding',?,?)",
        )
        .bind(jobId, id, now, now)
        .run();
      try {
        const chunks = await chunkDocument(extraction, id);
        if (chunks.length > 200)
          throw new AppError(
            413,
            'PHASE1_CHUNK_LIMIT',
            'Phase 1 supports up to 200 chunks; split the source or use Phase 2 ingestion.',
          );
        const key = baseKey(v);
        const metadata = registrationSchema.parse(JSON.parse(v.metadata_json));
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
        for (const c of chunks)
          if (metadata.topics.length)
            await db.batch(
              metadata.topics.map((t) =>
                db
                  .prepare(
                    'INSERT INTO knowledge_chunk_topics (chunk_id,topic_id) VALUES (?,?) ON CONFLICT DO NOTHING',
                  )
                  .bind(c.id, t),
              ),
            );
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
            chunkerVersion,
            embeddingModel: embeddings.identity,
            dimensions: embeddings.dimensions,
            chunkIds: chunks.map((c) => c.id),
            vectorIds: children.map((c) => c.id),
            warnings: extraction.warnings,
            indexedAt: now,
          }),
        );
        await bucket.put(
          `knowledge/validation/${key}/report.json`,
          JSON.stringify({
            sourceHashVerified: true,
            pageProvenanceChecked: true,
            clinicalReview: 'required',
            warnings: extraction.warnings,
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
          warnings: extraction.warnings,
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
      await db.batch([
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='review_required',updated_at=? WHERE id=? AND state='indexing'",
          )
          .bind(new Date().toISOString(), id),
        db
          .prepare(
            "UPDATE knowledge_ingestion_jobs SET state='review_required',updated_at=? WHERE document_version_id=? AND state='indexing'",
          )
          .bind(new Date().toISOString(), id),
      ]);
      return { state: 'review_required', verified: present.size, expected: rows.length };
    },
    async publish(id: string, reviewerId: string, notes: string) {
      const v = await version(id);
      if (
        v.state !== 'review_required' ||
        !v.extraction_hash ||
        v.embedding_model !== embeddings.identity
      )
        throw new AppError(
          409,
          'REVIEW_NOT_READY',
          'Verify indexing and review the source before publication.',
        );
      const now = new Date().toISOString();
      await db.batch([
        db
          .prepare(
            "UPDATE knowledge_chunks SET status='retired',updated_at=? WHERE document_version_id IN (SELECT id FROM knowledge_document_versions WHERE document_id=? AND state='ready') AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='review_required')",
          )
          .bind(now, v.document_id, id),
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='retired',updated_at=? WHERE document_id=? AND state='ready' AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='review_required')",
          )
          .bind(now, v.document_id, id),
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='ready',updated_at=? WHERE id=? AND state='review_required'",
          )
          .bind(now, id),
        db
          .prepare(
            "UPDATE knowledge_chunks SET status='active',updated_at=? WHERE document_version_id=? AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='ready')",
          )
          .bind(now, id, id),
        db
          .prepare(
            "INSERT INTO knowledge_reviews (id,document_version_id,reviewer_id,decision,notes,extraction_hash,created_at) VALUES (?,?,?,'approved',?,?,?)",
          )
          .bind(crypto.randomUUID(), id, reviewerId, notes, v.extraction_hash, now),
      ]);
      return version(id);
    },
    async retry(id: string) {
      await version(id);
      const now = new Date().toISOString(),
        expired = new Date(Date.now() - 5 * 60000).toISOString();
      const reset = await db
        .prepare(
          "UPDATE knowledge_document_versions SET state='failed',ingestion_token=NULL,updated_at=? WHERE id=? AND (state='failed' OR (state='embedding' AND updated_at<?)) RETURNING id",
        )
        .bind(now, id, expired)
        .first();
      if (!reset)
        throw new AppError(
          409,
          'RETRY_NOT_READY',
          'Only failed attempts or indexing requests interrupted for at least five minutes can be retried.',
        );
      await db
        .prepare(
          "UPDATE knowledge_ingestion_jobs SET state='failed',error_code='ADMIN_RETRY',updated_at=? WHERE document_version_id=? AND state='embedding'",
        )
        .bind(now, id)
        .run();
      return {
        state: 'failed',
        next: 'Resubmit the identical extraction through /ingest.',
      };
    },
    async retire(id: string) {
      const v = await version(id);
      if (v.state === 'archived')
        throw new AppError(409, 'VERSION_ARCHIVED', 'Archived versions are immutable.');
      if (['embedding', 'syncing'].includes(v.state))
        throw new AppError(
          409,
          'INGESTION_IN_PROGRESS',
          'Wait for the current ingestion to finish before retiring this version.',
        );
      const now = new Date().toISOString();
      await db.batch([
        db
          .prepare(
            "UPDATE knowledge_sync_sessions SET state='cancelled',updated_at=? WHERE version_id=? AND state='active'",
          )
          .bind(now, id),
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='retired',updated_at=? WHERE id=?",
          )
          .bind(now, id),
        db
          .prepare(
            "UPDATE knowledge_chunks SET status='retired',updated_at=? WHERE document_version_id=?",
          )
          .bind(now, id),
      ]);
      return version(id);
    },
    async search(
      query: string,
      limit: number,
      options: RetrievalOptions = {},
    ): Promise<KnowledgeSearchResult[]> {
      return (await retrieve(deps, query, limit, options)).results;
    },
    async searchReport(query: string, limit: number, options: RetrievalOptions = {}) {
      return retrieve(deps, query, limit, options);
    },
  };
}
export type KnowledgeService = ReturnType<typeof knowledgeService>;
export type { KnowledgeChunk };
