import { registrationSchema } from '../../../../../packages/knowledge/src/types';
import { knowledgeService } from './service';
import { knowledgeAdapters, type KnowledgeEnvironment } from './adapters';
import { AppError } from '../../utils/errors';

export function studioService(env: KnowledgeEnvironment) {
  const { db } = knowledgeAdapters(env),
    service = knowledgeService(knowledgeAdapters(env));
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
      await db.batch([
        db
          .prepare(
            "UPDATE knowledge_document_versions SET metadata_json=?,updated_at=? WHERE id=? AND state IN ('uploaded','draft','failed','review_required')",
          )
          .bind(JSON.stringify(metadata), new Date().toISOString(), id),
        db
          .prepare('INSERT INTO knowledge_admin_audit VALUES (?,?,?,?,?,?)')
          .bind(
            crypto.randomUUID(),
            actor,
            'metadata',
            id,
            JSON.stringify({ before: prior, after: metadata }),
            new Date().toISOString(),
          ),
      ]);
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
        await db
          .prepare(
            "UPDATE knowledge_document_versions SET state='indexing' WHERE id=? AND state='draft' AND extraction_hash IS NOT NULL",
          )
          .bind(id)
          .run();
        await service.verify(id);
      } else {
        await db.batch([
          db
            .prepare(
              'UPDATE knowledge_document_versions SET state=?,updated_at=? WHERE id=? AND state=?',
            )
            .bind(
              target === 'draft' && !v.extraction_hash ? 'uploaded' : target,
              new Date().toISOString(),
              id,
              v.state,
            ),
          db
            .prepare(
              "UPDATE knowledge_chunks SET status='draft',updated_at=? WHERE document_version_id=? AND status!='retired'",
            )
            .bind(new Date().toISOString(), id),
        ]);
      }
      await audit(actor, 'lifecycle:' + target, id);
      return service.version(id);
    },
    async history(id: string) {
      const v = await service.version(id);
      return {
        versions: (
          await db
            .prepare(
              'SELECT id,version,state,metadata_json,created_at,updated_at FROM knowledge_document_versions WHERE document_id=? ORDER BY created_at DESC',
            )
            .bind(v.document_id)
            .all()
        ).results,
        reviews: (
          await db
            .prepare(
              'SELECT * FROM knowledge_reviews WHERE document_version_id IN (SELECT id FROM knowledge_document_versions WHERE document_id=?) ORDER BY created_at DESC',
            )
            .bind(v.document_id)
            .all()
        ).results,
        audit: (
          await db
            .prepare(
              'SELECT * FROM knowledge_admin_audit WHERE resource IN (SELECT id FROM knowledge_document_versions WHERE document_id=?) ORDER BY created_at DESC LIMIT 100',
            )
            .bind(v.document_id)
            .all()
        ).results,
      };
    },
  };
}
