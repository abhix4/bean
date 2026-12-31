import { registrationSchema } from '../../../../../packages/knowledge/src/types';
import { knowledgeService } from './service';
import { knowledgeAdapters, type KnowledgeEnvironment } from './adapters';
import { AppError } from '../../utils/errors';

export function studioService(env: KnowledgeEnvironment) {
  const deps = knowledgeAdapters(env),
    { db } = deps,
    service = knowledgeService(deps);
  const versionChanged = () =>
    new AppError(409, 'VERSION_CHANGED', 'This version changed. Reload before editing.');
  async function audit(
    actor: string,
    action: string,
    resource: string,
    details: unknown = {},
  ) {
    return db
      .prepare('INSERT INTO knowledge_admin_audit VALUES (?,?,?,?,?,?)')
      .bind(
        crypto.randomUUID(),
        actor,
        action,
        resource,
        JSON.stringify(details),
        new Date().toISOString(),
      )
      .run();
  }
  return {
    audit,
    async metadata(id: string, raw: unknown, actor: string) {
      const metadata = registrationSchema.parse(raw),
        v = await service.version(id);
      if (!['uploaded', 'draft', 'failed', 'review_required'].includes(v.state))
        throw new AppError(
          409,
          'VERSION_IMMUTABLE',
          'Create a new version to edit a published, retired, archived or processing source.',
        );
      const prior = registrationSchema.parse(JSON.parse(v.metadata_json));
      if (
        metadata.title !== prior.title ||
        metadata.sourceUrl !== prior.sourceUrl ||
        metadata.version !== prior.version
      )
        throw new AppError(
          409,
          'IDENTITY_IMMUTABLE',
          'Title, source URL and version identify the document. Register a new version to change them.',
        );
      const auditId = crypto.randomUUID(),
        now = new Date().toISOString();
      const audited = 'EXISTS(SELECT 1 FROM knowledge_admin_audit WHERE id=?)';
      const [updated] = await db.batch([
        db
          .prepare(
            `INSERT INTO knowledge_admin_audit
            SELECT ?,?,'metadata',id,?,? FROM knowledge_document_versions
            WHERE id=? AND state=? AND metadata_json=?`,
          )
          .bind(
            auditId,
            actor,
            JSON.stringify({ before: prior, after: metadata }),
            now,
            id,
            v.state,
            v.metadata_json,
          ),
        db
          .prepare(
            `UPDATE knowledge_document_versions SET metadata_json=?,updated_at=? WHERE id=? AND ${audited}`,
          )
          .bind(JSON.stringify(metadata), now, id, auditId),
        db
          .prepare(
            `INSERT OR IGNORE INTO knowledge_topics(id,name)
          SELECT value,replace(value,'-',' ') FROM json_each(?) WHERE ${audited}`,
          )
          .bind(JSON.stringify(metadata.topics), auditId),
        db
          .prepare(
            `DELETE FROM knowledge_chunk_topics
          WHERE chunk_id IN (SELECT id FROM knowledge_chunks WHERE document_version_id=?)
          AND topic_id NOT IN (SELECT value FROM json_each(?)) AND ${audited}`,
          )
          .bind(id, JSON.stringify(metadata.topics), auditId),
        db
          .prepare(
            `INSERT OR IGNORE INTO knowledge_chunk_topics(chunk_id,topic_id)
          SELECT c.id,t.value FROM knowledge_chunks c JOIN json_each(?) t
          WHERE c.document_version_id=? AND ${audited}`,
          )
          .bind(JSON.stringify(metadata.topics), id, auditId),
      ]);
      if (!updated.meta.changes) throw versionChanged();
      return service.version(id);
    },
    async lifecycle(id: string, target: 'draft' | 'review' | 'archived', actor: string) {
      const v = await service.version(id);
      if (target === 'archived' && v.state !== 'retired')
        throw new AppError(409, 'RETIRE_FIRST', 'Retire the version before archiving.');
      if (
        target === 'draft' &&
        !['uploaded', 'draft', 'review_required'].includes(v.state)
      )
        throw new AppError(
          409,
          'INVALID_TRANSITION',
          'Only uploaded or review versions can return to draft.',
        );
      if (target === 'review') {
        if (v.state !== 'draft')
          throw new AppError(
            409,
            'INVALID_TRANSITION',
            'Review requires a draft with verified indexing.',
          );
        // Restore only the existing verification gate; verify checks child-vector visibility.
        const transition = await db
          .prepare(
            "UPDATE knowledge_document_versions SET state='indexing',updated_at=? WHERE id=? AND state='draft' AND extraction_hash IS NOT NULL",
          )
          .bind(new Date().toISOString(), id)
          .run();
        if (!transition.meta.changes) throw versionChanged();
        await service.verify(id);
      } else {
        // Only unapproved versions enter draft. Their chunks are already draft.
        // Archived chunks must retain their retired/vector-removed status.
        const transition = await db
          .prepare(
            'UPDATE knowledge_document_versions SET state=?,updated_at=? WHERE id=? AND state=?',
          )
          .bind(
            target === 'draft' && !v.extraction_hash ? 'uploaded' : target,
            new Date().toISOString(),
            id,
            v.state,
          )
          .run();
        if (!transition.meta.changes) throw versionChanged();
      }
      await audit(actor, 'lifecycle:' + target, id);
      return service.version(id);
    },
    async history(id: string) {
      const v = await service.version(id);
      const [versions, reviews, audit] = await db.batch([
        db
          .prepare(
            'SELECT id,version,state,metadata_json,created_at,updated_at FROM knowledge_document_versions WHERE document_id=? ORDER BY created_at DESC',
          )
          .bind(v.document_id),
        db
          .prepare(
            'SELECT * FROM knowledge_reviews WHERE document_version_id IN (SELECT id FROM knowledge_document_versions WHERE document_id=?) ORDER BY created_at DESC',
          )
          .bind(v.document_id),
        db
          .prepare(
            'SELECT * FROM knowledge_admin_audit WHERE resource IN (SELECT id FROM knowledge_document_versions WHERE document_id=?) ORDER BY created_at DESC LIMIT 100',
          )
          .bind(v.document_id),
      ]);
      return {
        versions: versions.results,
        reviews: reviews.results,
        audit: audit.results,
      };
    },
  };
}
