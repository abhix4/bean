import { operation } from '../../utils/operation';
import { retrieve } from './retrieval';
import { type RetrievalOptions } from '../../../../../packages/knowledge/src/retrieval';
import { sha256 } from '../../../../../packages/knowledge/src/hash';
import {
  registrationSchema,
  initialTopics,
  type CitationSource,
  type KnowledgeChunk,
  type KnowledgeSearchResult,
  type Registration,
} from '../../../../../packages/knowledge/src/types';
import { AppError } from '../../utils/errors';

import { knowledgeIngestion } from './ingestion';
import type { KnowledgeStorage, VersionRow } from './storage-types';

export function knowledgeService(deps: KnowledgeStorage) {
  const { db, bucket, embeddings } = deps;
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
  const registerSource = async (
    metadata: Registration,
    checksum: string,
    userId: string,
    bytes?: Uint8Array,
  ) => {
    const sourceId = await sha256(metadata.sourceUrl);
    const documentId = await sha256(`${sourceId}:${metadata.title}`);
    const id = await sha256(`${documentId}:${metadata.version}:${checksum}`);
    const conflict = await operation(
      'KNOWLEDGE_LOOKUP_FAILED',
      'Could not check the local document library. No document was registered.',
      () =>
        db
          .prepare(
            'SELECT * FROM knowledge_document_versions WHERE document_id=? AND version=?',
          )
          .bind(documentId, metadata.version)
          .first<VersionRow>(),
    );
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
      : `knowledge/originals/${documentId}/${id}/manifest.json`;
    if (bytes)
      await operation(
        'KNOWLEDGE_SOURCE_STORAGE_FAILED',
        'Could not save the PDF to local knowledge storage. No document was registered.',
        () =>
          bucket.put(originalKey, bytes, {
            httpMetadata: { contentType: 'application/pdf' },
          }),
      );
    await operation(
      'KNOWLEDGE_REGISTRATION_FAILED',
      'Could not save the document registration in the local knowledge database. The document is not searchable.',
      () =>
        db.batch([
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
          db
            .prepare(
              "INSERT OR IGNORE INTO knowledge_topics(id,name) SELECT value,replace(value,'-',' ') FROM json_each(?)",
            )
            .bind(JSON.stringify([...initialTopics, ...metadata.topics])),
        ]),
    );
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
      const bytes = new Uint8Array(
        await operation(
          'KNOWLEDGE_FILE_READ_FAILED',
          'Could not read the uploaded PDF. Reselect the file and retry.',
          () => file.arrayBuffer(),
        ),
      );
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-')
        throw new AppError(415, 'KNOWLEDGE_PDF_REQUIRED', 'Upload a PDF document.');
      const checksum = await operation(
        'KNOWLEDGE_CHECKSUM_FAILED',
        'Could not verify the uploaded PDF. No document was registered.',
        () => sha256(bytes),
      );
      return registerSource(metadata, checksum, userId, bytes);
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
    ...knowledgeIngestion(deps, version),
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
      // Use the review ID as a transaction-local guard. If another administrator
      // changed the version, none of the replacement or activation updates run.
      const now = new Date().toISOString(),
        reviewId = crypto.randomUUID();
      const approved = 'EXISTS(SELECT 1 FROM knowledge_reviews WHERE id=?)';
      const [review] = await db.batch([
        db
          .prepare(
            `INSERT INTO knowledge_reviews (id,document_version_id,reviewer_id,decision,notes,extraction_hash,created_at)
          SELECT ?,id,?,'approved',?,extraction_hash,? FROM knowledge_document_versions
          WHERE id=? AND state='review_required' AND extraction_hash=? AND embedding_model=? AND metadata_json=?`,
          )
          .bind(
            reviewId,
            reviewerId,
            notes,
            now,
            id,
            v.extraction_hash,
            embeddings.identity,
            v.metadata_json,
          ),
        db
          .prepare(
            `UPDATE knowledge_chunks SET status='retired',updated_at=?
            WHERE document_version_id IN (SELECT id FROM knowledge_document_versions WHERE document_id=? AND state='ready')
            AND ${approved}`,
          )
          .bind(now, v.document_id, reviewId),
        db
          .prepare(
            `UPDATE knowledge_document_versions SET state='retired',updated_at=? WHERE document_id=? AND state='ready' AND ${approved}`,
          )
          .bind(now, v.document_id, reviewId),
        db
          .prepare(
            `UPDATE knowledge_document_versions SET state='ready',updated_at=? WHERE id=? AND ${approved}`,
          )
          .bind(now, id, reviewId),
        db
          .prepare(
            `UPDATE knowledge_chunks SET status='active',updated_at=? WHERE document_version_id=? AND ${approved}`,
          )
          .bind(now, id, reviewId),
      ]);
      if (!review.meta.changes)
        throw new AppError(
          409,
          'REVIEW_NOT_READY',
          'This version changed during review. Reload before approving.',
        );
      return version(id);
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
      if (v.state === 'retired') return v;
      const now = new Date().toISOString();
      const [retired] = await db.batch([
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='retired',updated_at=? WHERE id=? AND state=?",
          )
          .bind(now, id, v.state),
        db
          .prepare(
            "UPDATE knowledge_chunks SET status='retired',updated_at=? WHERE document_version_id=? AND status!='retired_vector_removed' AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='retired')",
          )
          .bind(now, id, id),
      ]);
      if (!retired.meta.changes)
        throw new AppError(
          409,
          'VERSION_CHANGED',
          'This version changed. Reload before retiring.',
        );
      return version(id);
    },
    // Recheck every citation in the passage against a single database snapshot.
    async eligible(
      sources: Pick<
        CitationSource,
        'chunkId' | 'documentId' | 'documentVersionId' | 'version'
      >[],
    ) {
      if (!sources.length) return false;
      const keys = sources.map((s) => [
        s.chunkId,
        s.documentVersionId,
        s.documentId,
        s.version,
      ]);
      const row = await db
        .prepare(
          `
        SELECT COUNT(*) AS n FROM json_each(?) s
        JOIN knowledge_chunks c ON c.id=json_extract(s.value,'$[0]')
        JOIN knowledge_document_versions v ON v.id=c.document_version_id
        WHERE c.document_version_id=json_extract(s.value,'$[1]')
          AND v.document_id=json_extract(s.value,'$[2]') AND v.version=json_extract(s.value,'$[3]')
          AND c.status='active' AND v.state='ready' AND v.embedding_model=?
          AND EXISTS(SELECT 1 FROM knowledge_reviews r WHERE r.document_version_id=v.id
            AND r.decision='approved' AND r.extraction_hash=v.extraction_hash)`,
        )
        .bind(JSON.stringify(keys), embeddings.identity)
        .first<{ n: number }>();
      return row?.n === sources.length;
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
