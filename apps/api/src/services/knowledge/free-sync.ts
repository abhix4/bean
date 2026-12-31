import { z } from 'zod';
import { sha256 } from '../../../../../packages/knowledge/src/hash';
import { tokenCount } from '../../../../../packages/knowledge/src/chunking';
import {
  embedBatches,
  validateVectors,
  type EmbeddingProvider,
} from '../../../../../packages/knowledge/src/embeddings';
import {
  freshBudget,
  reserveBudget,
  quota,
  BudgetPause,
  type BudgetState,
  type Usage,
} from '../../../../../packages/knowledge/src/budget';
import { registrationSchema } from '../../../../../packages/knowledge/src/types';
import { knowledgeService } from './service';
import type { VectorStore } from './adapters';
import { AppError } from '../../utils/errors';

const hex = z.string().regex(/^[a-f0-9]{64}$/);
export const syncStartSchema = z
  .object({
    metadata: registrationSchema,
    sourceSha256: hex,
    manifestHash: hex,
    expectedChunks: z.number().int().min(1).max(100000),
    expectedChildren: z.number().int().min(1).max(100000),
    expectedParts: z.number().int().min(1).max(4096),
    expectedArtifacts: z.number().int().min(1).max(100000),
    sourceBytes: z
      .number()
      .int()
      .min(5)
      .max(4 * 1024 ** 3),
  })
  .strict();
export const syncChunkSchema = z
  .object({
    id: hex,
    documentVersionId: hex,
    parentChunkId: hex.nullable(),
    kind: z.enum(['parent', 'child']),
    content: z.string().min(1).max(24000),
    retrievalText: z.string().min(1).max(24000),
    headingPath: z.array(z.string().max(300)).max(12),
    pageStart: z.number().int().min(1),
    pageEnd: z.number().int().min(1),
    printedPageLabel: z.string().max(30).optional(),
    blockIds: z.array(z.string().max(160)).min(1).max(500),
    contentHash: hex,
    tokenCount: z.number().int().min(1).max(2500),
  })
  .strict();
export const syncBatchSchema = z
  .object({ chunks: z.array(syncChunkSchema).min(1).max(2) })
  .strict();
type Session = {
  id: string;
  version_id: string;
  manifest_hash: string;
  checksum: string;
  expected_chunks: number;
  expected_children: number;
  expected_parts: number;
  expected_artifacts: number;
  model: string;
  state: string;
};
type Receipt = {
  id: string;
  session_id: string;
  kind: string;
  ordinal: number;
  payload_hash: string;
  state: string;
  data: string;
};

export function freeSync(deps: {
  db: D1Database;
  bucket: R2Bucket;
  embeddings: EmbeddingProvider;
  vectors: VectorStore;
}) {
  const { db, bucket, embeddings, vectors } = deps;
  async function charge(cost: Usage) {
    // A single account-wide CAS row prevents parallel requests from independently spending the same headroom.
    for (let attempt = 0; attempt < 4; attempt++) {
      const row = await db
        .prepare("SELECT * FROM knowledge_cloud_budget WHERE id='account'")
        .first<{ state_json: string; revision: number }>();
      if (!row)
        throw new AppError(
          429,
          'FREE_TIER_PAUSED',
          'An administrator must configure a current account-wide usage baseline. Use fully local ingestion meanwhile.',
        );
      let next: BudgetState;
      try {
        next = reserveBudget(JSON.parse(row.state_json), cost);
      } catch (e) {
        if (e instanceof BudgetPause)
          throw new AppError(
            429,
            'FREE_TIER_PAUSED',
            `${e.metric}; resume after ${e.resumeAt || 'account reconciliation or capacity cleanup'}. Counters are estimates, not a billing guarantee.`,
          );
        throw e;
      }
      const updated = await db
        .prepare(
          "UPDATE knowledge_cloud_budget SET state_json=?,revision=revision+1 WHERE id='account' AND revision=? RETURNING id",
        )
        .bind(JSON.stringify(next), row.revision)
        .first();
      if (updated) return;
    }
    throw new AppError(429, 'BUDGET_BUSY', 'Budget is being updated; retry later.');
  }
  const requestCost: Usage = { workerRequests: 1, d1Reads: 40, d1Writes: 20 };
  async function session(id: string, active = true) {
    const row = await db
      .prepare(
        'SELECT s.*,v.checksum,v.ingestion_token,v.state AS version_state FROM knowledge_sync_sessions s JOIN knowledge_document_versions v ON v.id=s.version_id WHERE s.id=?',
      )
      .bind(id)
      .first<Session & { ingestion_token: string | null; version_state: string }>();
    if (!row)
      throw new AppError(404, 'SYNC_NOT_FOUND', 'Synchronization session not found.');
    if (row.model !== embeddings.identity)
      throw new AppError(
        409,
        'EMBEDDING_MODEL_MISMATCH',
        'This session uses a different embedding identity.',
      );
    if (
      active &&
      (row.state !== 'active' ||
        row.ingestion_token !== id ||
        row.version_state !== 'syncing')
    )
      throw new AppError(
        409,
        'SYNC_CANCELLED_OR_COMPLETE',
        'This synchronization attempt is no longer active.',
      );
    return row;
  }
  async function receipt(s: Session, kind: string, ordinal: number) {
    return db
      .prepare(
        'SELECT * FROM knowledge_sync_receipts WHERE session_id=? AND kind=? AND ordinal=?',
      )
      .bind(s.id, kind, ordinal)
      .first<Receipt>();
  }
  async function save(
    s: Session,
    kind: string,
    ordinal: number,
    payloadHash: string,
    state: string,
    data: unknown,
  ) {
    const id = await sha256(`${s.id}:${kind}:${ordinal}`);
    const row = await db
      .prepare(
        "INSERT INTO knowledge_sync_receipts (id,session_id,kind,ordinal,payload_hash,state,data,updated_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND ingestion_token=? AND state='syncing') ON CONFLICT(id) DO UPDATE SET state=excluded.state,data=excluded.data,updated_at=excluded.updated_at WHERE knowledge_sync_receipts.payload_hash=excluded.payload_hash RETURNING id",
      )
      .bind(
        id,
        s.id,
        kind,
        ordinal,
        payloadHash,
        state,
        JSON.stringify(data),
        new Date().toISOString(),
        s.version_id,
        s.id,
      )
      .first();
    if (!row)
      throw new AppError(
        409,
        'STALE_SYNC_ATTEMPT',
        'The attempt was cancelled or its payload changed.',
      );
  }
  async function indexLock(s: Session, ordinal: number) {
    const id = await sha256(`${s.id}:index-lock:${ordinal}`),
      owner = crypto.randomUUID(),
      now = Date.now();
    const acquired = await db
      .prepare(
        "INSERT INTO knowledge_sync_receipts(id,session_id,kind,ordinal,payload_hash,state,data,updated_at) SELECT ?,?,'lock',?,?,'held',?,? WHERE EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND ingestion_token=? AND state='syncing') ON CONFLICT(id) DO UPDATE SET state='held',data=excluded.data,updated_at=excluded.updated_at WHERE knowledge_sync_receipts.state='released' OR json_extract(knowledge_sync_receipts.data,'$.expires')<? RETURNING id",
      )
      .bind(
        id,
        s.id,
        ordinal,
        '0'.repeat(64),
        JSON.stringify({ owner, expires: now + 600000 }),
        new Date(now).toISOString(),
        s.version_id,
        s.id,
        now,
      )
      .first();
    if (!acquired)
      throw new AppError(
        429,
        'SYNC_BUSY',
        'This batch is already running. Retry after completion or the ten-minute lease expiry.',
      );
    return async () => {
      await db
        .prepare(
          "UPDATE knowledge_sync_receipts SET state='released' WHERE id=? AND json_extract(data,'$.owner')=?",
        )
        .bind(id, owner)
        .run();
    };
  }
  const checkedObject = async (key: string, expectedHash?: string) => {
    const obj = await bucket.get(key);
    if (!obj || obj.size > 256 * 1024)
      throw new AppError(
        409,
        'ARTIFACT_MISSING',
        'Bounded synchronization artifact missing.',
      );
    const text = await obj.text();
    if (expectedHash && (await sha256(text)) !== expectedHash)
      throw new AppError(
        409,
        'ARTIFACT_CHECKSUM_MISMATCH',
        'Stored artifact checksum differs.',
      );
    return JSON.parse(text);
  };
  return {
    async reserveSearch(query: string) {
      const row = await db
        .prepare("SELECT COUNT(*) AS n FROM knowledge_chunks WHERE kind='child'")
        .first<{ n: number }>();
      await charge({
        ...requestCost,
        d1Reads: Math.max(100, row?.n || 0),
        aiTokens: tokenCount(query),
        aiNeurons: Math.ceil(tokenCount(query) * 0.06),
        vectorQueriedDimensions: Math.max(1, row?.n || 0) * embeddings.dimensions,
      });
    },
    async budget() {
      const row = await db
        .prepare("SELECT state_json FROM knowledge_cloud_budget WHERE id='account'")
        .first<{ state_json: string }>();
      return {
        state: row ? JSON.parse(row.state_json) : freshBudget(),
        allowances: quota,
        conservative: true,
        billingGuarantee: false,
      };
    },
    async baseline(input: {
      baseline: Usage;
      observedAt: string;
      threshold?: number;
      reserve?: number;
    }) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const current = await db
          .prepare("SELECT * FROM knowledge_cloud_budget WHERE id='account'")
          .first<{ state_json: string; revision: number }>();
        const state = reserveBudget(
          { ...(current ? JSON.parse(current.state_json) : freshBudget()), ...input },
          {},
        );
        const updated = current
          ? await db
              .prepare(
                "UPDATE knowledge_cloud_budget SET state_json=?,revision=revision+1 WHERE id='account' AND revision=? RETURNING id",
              )
              .bind(JSON.stringify(state), current.revision)
              .first()
          : await db
              .prepare(
                "INSERT INTO knowledge_cloud_budget(id,state_json,revision) VALUES ('account',?,0) ON CONFLICT(id) DO NOTHING RETURNING id",
              )
              .bind(JSON.stringify(state))
              .first();
        if (updated) return this.budget();
      }
      throw new AppError(
        429,
        'BUDGET_BUSY',
        'Retry baseline reconciliation after concurrent operations complete.',
      );
    },
    async start(raw: z.infer<typeof syncStartSchema>, userId: string) {
      const input = syncStartSchema.parse(raw);
      if (input.expectedChildren > input.expectedChunks)
        throw new AppError(400, 'INVALID_COUNTS', 'Child count exceeds total chunks.');
      await charge({ ...requestCost, d1Reads: 100, d1Writes: 100 });
      const registered = await knowledgeService(deps).registerStored(
        input.sourceSha256,
        input.metadata,
        userId,
      );
      const version = registered.version;
      const previous = await db
        .prepare(
          'SELECT * FROM knowledge_sync_sessions WHERE version_id=? AND manifest_hash=? ORDER BY created_at DESC LIMIT 1',
        )
        .bind(version.id, input.manifestHash)
        .first<Session>();
      if (previous && previous.state !== 'cancelled') {
        if (previous.model !== embeddings.identity)
          throw new AppError(
            409,
            'EMBEDDING_MODEL_MISMATCH',
            'Use a new source version and a separate index for a different embedding identity.',
          );
        if (
          previous.expected_chunks !== input.expectedChunks ||
          previous.expected_children !== input.expectedChildren ||
          previous.expected_parts !== input.expectedParts ||
          previous.expected_artifacts !== input.expectedArtifacts
        )
          throw new AppError(
            409,
            'SYNC_PLAN_CHANGED',
            'Resume with the original manifest and expected counts.',
          );
        return {
          sessionId: previous.id,
          versionId: version.id,
          state: previous.state,
          model: previous.model,
        };
      }
      if (version.state !== 'uploaded' || version.extraction_hash)
        throw new AppError(
          409,
          'IMMUTABLE_VERSION',
          'Register a new source version for a different manifest.',
        );
      const budget = (await this.budget()).state as BudgetState;
      try {
        reserveBudget(budget, {
          vectorStoredDimensions: input.expectedChildren * embeddings.dimensions,
          r2Bytes: input.sourceBytes,
        });
      } catch (e) {
        if (e instanceof BudgetPause)
          throw new AppError(
            429,
            'FREE_TIER_CAPACITY',
            `The requested document cannot fit ${e.metric} headroom. Keep it local or remove retired cloud data; no plan upgrade is performed.`,
          );
        throw e;
      }
      const id = crypto.randomUUID(),
        now = new Date().toISOString();
      await db.batch([
        db
          .prepare(
            "INSERT INTO knowledge_sync_sessions (id,version_id,manifest_hash,expected_chunks,expected_children,expected_parts,expected_artifacts,model,state,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,'active',?,? WHERE NOT EXISTS(SELECT 1 FROM knowledge_sync_sessions WHERE state='active') AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND state='uploaded' AND extraction_hash IS NULL)",
          )
          .bind(
            id,
            version.id,
            input.manifestHash,
            input.expectedChunks,
            input.expectedChildren,
            input.expectedParts,
            input.expectedArtifacts,
            embeddings.identity,
            now,
            now,
            version.id,
          ),
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='syncing',ingestion_token=?,embedding_model=?,extraction_hash=?,updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM knowledge_sync_sessions WHERE id=?)",
          )
          .bind(id, embeddings.identity, input.manifestHash, now, version.id, id),
      ]);
      if (
        !(await db
          .prepare('SELECT id FROM knowledge_sync_sessions WHERE id=?')
          .bind(id)
          .first())
      )
        throw new AppError(
          429,
          'ONE_ACTIVE_SYNC_ONLY',
          'Finish or cancel the active cloud synchronization first.',
        );
      return {
        sessionId: id,
        versionId: version.id,
        state: 'active',
        model: embeddings.identity,
      };
    },
    async upload(
      id: string,
      kind: 'source' | 'artifact',
      ordinal: number,
      bytes: Uint8Array,
      expected: string,
      label: string,
    ) {
      const s = await session(id);
      if (
        ordinal < 0 ||
        ordinal >= (kind === 'source' ? s.expected_parts : s.expected_artifacts) ||
        bytes.length > 1024 * 1024 ||
        !bytes.length
      )
        throw new AppError(
          413,
          'PART_BUDGET',
          'Parts must be nonempty and at most 1 MiB, with a planned ordinal.',
        );
      await charge({ ...requestCost, r2ClassB: 1 });
      const digest = await sha256(bytes);
      if (
        digest !== expected ||
        (kind === 'source' && s.expected_parts === 1 && digest !== s.checksum)
      )
        throw new AppError(
          409,
          'PART_CHECKSUM_MISMATCH',
          'Upload part checksum differs.',
        );
      const old = await receipt(s, kind, ordinal);
      if (old) {
        if (old.payload_hash !== digest)
          throw new AppError(
            409,
            'PART_CONFLICT',
            'This ordinal already has different content.',
          );
        return { duplicate: true };
      }
      const key = `knowledge/blobs/${digest}`;
      if (!(await bucket.head(key))) {
        await charge({ r2Bytes: bytes.length, r2ClassA: 1 });
        await bucket.put(key, bytes, { customMetadata: { sha256: digest } });
      }
      await charge({ r2ClassA: 1, r2Bytes: 1024 });
      await bucket.put(
        `knowledge/receipts/${s.version_id}/${s.id}/${kind}-${ordinal}.json`,
        JSON.stringify({
          schemaVersion: 2,
          versionId: s.version_id,
          attemptId: s.id,
          stage: kind,
          ordinal,
          checksum: digest,
          model: s.model,
          createdAt: new Date().toISOString(),
          key,
          bytes: bytes.length,
          label,
        }),
      );
      await save(s, kind, ordinal, digest, 'complete', {
        key,
        bytes: bytes.length,
        label,
      });
      return { duplicate: false, key };
    },
    async chunks(id: string, ordinal: number, raw: z.infer<typeof syncBatchSchema>) {
      const s = await session(id),
        input = syncBatchSchema.parse(raw),
        payload = JSON.stringify(input),
        digest = await sha256(payload);
      if (
        ordinal < 0 ||
        ordinal >= s.expected_chunks ||
        new Set(input.chunks.map((c) => c.id)).size !== input.chunks.length
      )
        throw new AppError(
          422,
          'CHUNK_VALIDATION_FAILED',
          'Chunk batches need a planned ordinal and distinct identifiers.',
        );
      await charge(requestCost);
      const old = await receipt(s, 'chunks', ordinal);
      if (old) {
        if (old.payload_hash !== digest)
          throw new AppError(
            409,
            'BATCH_CONFLICT',
            'Chunk batch differs from its checkpoint.',
          );
        return { duplicate: true };
      }
      for (const c of input.chunks) {
        if (
          c.documentVersionId !== s.version_id ||
          c.contentHash !== (await sha256(c.content)) ||
          c.pageEnd < c.pageStart ||
          tokenCount(c.retrievalText) !== c.tokenCount ||
          (c.kind === 'child' && c.tokenCount > 480) ||
          (c.kind === 'parent' && c.parentChunkId)
        )
          throw new AppError(
            422,
            'CHUNK_VALIDATION_FAILED',
            'Chunk content, token count or provenance is invalid.',
          );
        if (
          c.kind === 'child' &&
          (!c.parentChunkId ||
            (!(await db
              .prepare(
                "SELECT id FROM knowledge_chunks WHERE id=? AND document_version_id=? AND kind='parent'",
              )
              .bind(c.parentChunkId, s.version_id)
              .first()) &&
              !input.chunks.some((p) => p.id === c.parentChunkId && p.kind === 'parent')))
        )
          throw new AppError(
            422,
            'PARENT_PROVENANCE_MISMATCH',
            'Child parent must belong to the same source version.',
          );
      }
      await charge({
        d1Writes: input.chunks.length * 12,
        d1Bytes: payload.length * 6,
        d1DatabaseBytes: payload.length * 6,
        r2Bytes: payload.length * 3,
        r2ClassA: 1,
      });
      const now = new Date().toISOString();
      const inserted = await db.batch(
        input.chunks.map((c) =>
          db
            .prepare(
              `INSERT INTO knowledge_chunks (id,document_version_id,parent_chunk_id,kind,content,retrieval_text,heading_path,page_start,page_end,printed_page_label,block_ids,content_hash,token_count,status,created_at,updated_at) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,? WHERE EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND ingestion_token=? AND state='syncing') ON CONFLICT(id) DO UPDATE SET updated_at=excluded.updated_at
              WHERE knowledge_chunks.document_version_id=excluded.document_version_id
              AND knowledge_chunks.kind=excluded.kind AND knowledge_chunks.status='draft'
              AND knowledge_chunks.parent_chunk_id IS excluded.parent_chunk_id
              AND knowledge_chunks.content_hash=excluded.content_hash
              AND knowledge_chunks.retrieval_text=excluded.retrieval_text
              AND knowledge_chunks.heading_path=excluded.heading_path
              AND knowledge_chunks.page_start=excluded.page_start AND knowledge_chunks.page_end=excluded.page_end
              AND knowledge_chunks.printed_page_label IS excluded.printed_page_label
              AND knowledge_chunks.block_ids=excluded.block_ids`,
            )
            .bind(
              c.id,
              s.version_id,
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
              s.version_id,
              s.id,
            ),
        ),
      );
      if (inserted.some((r) => !r.meta.changes))
        throw new AppError(
          409,
          'BATCH_CONFLICT',
          'Existing chunk content or provenance differs from this batch.',
        );
      const key = `knowledge/sync/${s.version_id}/${s.id}/chunks-${ordinal}-${digest}.json`;
      await bucket.put(key, payload, {
        customMetadata: {
          sha256: digest,
          schemaVersion: '2',
          attemptId: s.id,
          model: s.model,
        },
      });
      await save(s, 'chunks', ordinal, digest, 'complete', {
        key,
        count: input.chunks.length,
        children: input.chunks.filter((c) => c.kind === 'child').map((c) => c.id),
      });
      return { duplicate: false };
    },
    async index(id: string, ordinal: number, acceptUncertain = false) {
      const s = await session(id);
      await charge({ ...requestCost, r2ClassB: 4 });
      const release = await indexLock(s, ordinal);
      try {
        const chunks = await receipt(s, 'chunks', ordinal);
        if (!chunks) throw new AppError(409, 'CHUNKS_REQUIRED', 'Upload chunks first.');
        const old = await receipt(s, 'index', ordinal);
        if (old?.state === 'verified') return { state: 'verified', duplicate: true };
        const data = JSON.parse(chunks.data),
          body = await checkedObject(data.key, chunks.payload_hash);
        const children = syncBatchSchema
          .parse(body)
          .chunks.filter((c) => c.kind === 'child');
        if (!children.length) {
          await save(s, 'index', ordinal, chunks.payload_hash, 'verified', {
            children: 0,
          });
          return { state: 'verified' };
        }
        const values: number[][] = Array(children.length),
          missing: number[] = [];
        const keys = await Promise.all(
          children.map(
            async (c) =>
              `knowledge/embeddings/${encodeURIComponent(s.model)}/${await sha256(c.retrievalText)}.json`,
          ),
        );
        for (let i = 0; i < children.length; i++) {
          const cached = await bucket.get(keys[i]);
          if (cached) {
            const saved = await cached.json<{ model: string; values: number[][] }>();
            if (saved.model !== s.model)
              throw new AppError(
                409,
                'EMBEDDING_MODEL_MISMATCH',
                'Cached model identity differs.',
              );
            values[i] = validateVectors(saved.values, 1, embeddings.dimensions)[0];
          } else missing.push(i);
        }
        if (missing.length) {
          if (old?.state === 'embedding' && !acceptUncertain)
            throw new AppError(
              409,
              'UNCERTAIN_EMBEDDING',
              'The previous inference may have completed without a receipt. Explicitly accept a possible repeated inference before retrying.',
            );
          const tokens = missing.reduce((n, i) => n + children[i].tokenCount, 0);
          await charge({
            aiTokens: tokens,
            aiNeurons: Math.ceil(tokens * 0.02),
            r2ClassA: missing.length,
            r2Bytes: missing.length * embeddings.dimensions * 24,
          });
          await save(s, 'index', ordinal, chunks.payload_hash, 'embedding', {
            children: children.length,
          });
          let generated: number[][];
          try {
            generated = await embedBatches(
              embeddings,
              missing.map((i) => children[i].retrievalText),
              2,
              async () => {},
              0,
            );
          } catch {
            throw new AppError(
              503,
              'UNCERTAIN_EMBEDDING',
              'Inference did not produce a durable artifact. Retry explicitly with acceptUncertain after checking provider usage.',
            );
          }
          for (let j = 0; j < missing.length; j++) {
            const i = missing[j];
            values[i] = generated[j];
            await bucket.put(
              keys[i],
              JSON.stringify({ model: s.model, values: [generated[j]] }),
              { customMetadata: { schemaVersion: '2', attemptId: s.id } },
            );
          }
          await save(s, 'index', ordinal, chunks.payload_hash, 'embedded', {
            children: children.length,
          });
        }
        await session(id);
        const ids = children.map((c) => c.id),
          present = new Set(await vectors.present(ids));
        if (!ids.every((key) => present.has(key))) {
          if (old?.state === 'indexing' && !acceptUncertain)
            return {
              state: 'indexing',
              uncertain: true,
              retry:
                'Previous mutation is ambiguous; wait for visibility or explicitly accept an uncertain retry.',
            };
          if (old?.state !== 'indexed') {
            await charge({
              vectorStoredDimensions: children.length * embeddings.dimensions,
              vectorQueriedDimensions: children.length * embeddings.dimensions,
            });
            // Record the attempt before the external mutation. A timeout can
            // happen after Vectorize accepted it but before we saved a receipt.
            await save(s, 'index', ordinal, chunks.payload_hash, 'indexing', {
              children: children.length,
            });
            await vectors.upsert(
              children.map((c, i) => ({ id: c.id, values: values[i] })),
            );
            await save(s, 'index', ordinal, chunks.payload_hash, 'indexed', {
              children: children.length,
            });
          }
          const visible = new Set(await vectors.present(ids));
          if (!ids.every((key) => visible.has(key)))
            return {
              state: 'indexing',
              retry: 'visibility only; no repeated embedding or mutation',
            };
        }
        await save(s, 'index', ordinal, chunks.payload_hash, 'verified', {
          children: children.length,
        });
        return { state: 'verified' };
      } finally {
        await release();
      }
    },
    async progress(id: string) {
      await charge(requestCost);
      const s = await session(id, false);
      const counts = (
        await db
          .prepare(
            'SELECT kind,state,COUNT(*) AS count FROM knowledge_sync_receipts WHERE session_id=? GROUP BY kind,state',
          )
          .bind(id)
          .all()
      ).results;
      return { session: s, counts, billingGuarantee: false };
    },
    async cancel(id: string) {
      const s = await session(id, false);
      if (s.state === 'complete')
        throw new AppError(
          409,
          'ALREADY_COMPLETE',
          'Retire a completed source through the existing retirement API.',
        );
      if (s.state === 'cancelled') return { state: 'cancelled' };
      const [cancelled] = await db.batch([
        db
          .prepare(
            "UPDATE knowledge_sync_sessions SET state='cancelled',updated_at=? WHERE id=? AND state='active'",
          )
          .bind(new Date().toISOString(), id),
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='cancelled',ingestion_token=NULL,updated_at=? WHERE id=? AND ingestion_token=? AND state='syncing'",
          )
          .bind(new Date().toISOString(), s.version_id, id),
      ]);
      if (!cancelled.meta.changes && (await session(id, false)).state !== 'cancelled')
        throw new AppError(
          409,
          'ALREADY_COMPLETE',
          'Synchronization has already completed.',
        );
      return { state: 'cancelled' };
    },
    async finish(id: string) {
      const s = await session(id, false);
      if (s.state === 'complete') return { state: 'complete', reviewRequired: true };
      await session(id);
      await charge({
        ...requestCost,
        d1Reads: s.expected_chunks * 4 + 100,
        r2ClassA: 2,
        r2Bytes: 65536,
      });
      const counts = await db
        .prepare(
          `SELECT COUNT(*) AS total,SUM(CASE WHEN kind='child' THEN 1 ELSE 0 END) AS children,
            (SELECT COUNT(DISTINCT child.value) FROM knowledge_sync_receipts r
              JOIN json_each(r.data,'$.children') child
              WHERE r.session_id=? AND r.kind='chunks' AND r.state='complete') AS receipted
            FROM knowledge_chunks WHERE document_version_id=?`,
        )
        .bind(id, s.version_id)
        .first<{ total: number; children: number; receipted: number }>();
      const receipts = (
        await db
          .prepare(
            `SELECT kind,state,COUNT(*) AS n,SUM(json_extract(data,'$.count')) AS chunks
              FROM knowledge_sync_receipts WHERE session_id=? GROUP BY kind,state`,
          )
          .bind(id)
          .all<{ kind: string; state: string; n: number; chunks: number | null }>()
      ).results;
      const n = (kind: string, state: string) =>
        receipts.find((r) => r.kind === kind && r.state === state)?.n || 0;
      if (
        counts?.total !== s.expected_chunks ||
        counts.children !== s.expected_children ||
        counts.receipted !== s.expected_children ||
        receipts.find((r) => r.kind === 'chunks' && r.state === 'complete')?.chunks !==
          s.expected_chunks ||
        n('source', 'complete') !== s.expected_parts ||
        n('artifact', 'complete') !== s.expected_artifacts ||
        n('chunks', 'complete') !== n('index', 'verified')
      )
        throw new AppError(
          409,
          'SYNC_INCOMPLETE',
          'All original parts, artifacts, chunks and visible vectors must be verified before review.',
        );
      const key = `knowledge/manifests/${s.version_id}/${id}/manifest.json`;
      const original = await db
        .prepare(
          'SELECT checksum,original_key FROM knowledge_document_versions WHERE id=?',
        )
        .bind(s.version_id)
        .first<{ checksum: string; original_key: string }>();
      const size = await db
        .prepare(
          "SELECT SUM(json_extract(data,'$.bytes')) AS bytes FROM knowledge_sync_receipts WHERE session_id=? AND kind='source'",
        )
        .bind(id)
        .first<{ bytes: number }>();
      if (!original)
        throw new AppError(
          409,
          'SOURCE_NOT_FOUND',
          'Source registration no longer exists.',
        );
      // A Studio upload may already own a complete PDF. Never replace it with
      // the multipart synchronization manifest.
      if (original.original_key.endsWith('/manifest.json'))
        await bucket.put(
          original.original_key,
          JSON.stringify({
            schemaVersion: 2,
            sourceSha256: original.checksum,
            bytes: size?.bytes || 0,
            partBytes: 1024 * 1024,
            partCount: s.expected_parts,
            receiptPrefix: `knowledge/receipts/${s.version_id}/${id}/source-`,
            checksumVerified: 'locally; each upload part verified by Worker',
            attemptId: id,
            createdAt: new Date().toISOString(),
          }),
        );
      await bucket.put(
        key,
        JSON.stringify({
          schemaVersion: 2,
          ...s,
          provenance:
            'admin-uploaded; source SHA-256 verified locally, part checksums verified by API',
          createdAt: new Date().toISOString(),
          clinicalReview: 'required',
        }),
      );
      await db.batch([
        db
          .prepare(
            "UPDATE knowledge_document_versions SET state='review_required',chunk_count=?,manifest_key=?,updated_at=? WHERE id=? AND ingestion_token=? AND state='syncing' AND (SELECT count(*) FROM knowledge_chunks WHERE document_version_id=?)=?",
          )
          .bind(
            counts.total,
            key,
            new Date().toISOString(),
            s.version_id,
            id,
            s.version_id,
            counts.total,
          ),
        db
          .prepare(
            "UPDATE knowledge_sync_sessions SET state='complete',updated_at=? WHERE id=? AND EXISTS(SELECT 1 FROM knowledge_document_versions WHERE id=? AND ingestion_token=? AND state='review_required')",
          )
          .bind(new Date().toISOString(), id, s.version_id, id),
      ]);
      const current = await session(id, false);
      if (current.state !== 'complete')
        throw new AppError(
          409,
          'SYNC_INCOMPLETE',
          'Synchronization changed before completion.',
        );
      return { state: current.state, reviewRequired: true };
    },
    async pruneRetired(versionId: string, limit = 20) {
      await charge({ ...requestCost, r2ClassB: 1 });
      const v = await db
        .prepare('SELECT state FROM knowledge_document_versions WHERE id=?')
        .bind(versionId)
        .first<{ state: string }>();
      if (v?.state !== 'retired' || !vectors.remove)
        throw new AppError(
          409,
          'RETIRE_BEFORE_PRUNING',
          'Only retired source vectors can be removed.',
        );
      const rows = (
        await db
          .prepare(
            "SELECT id FROM knowledge_chunks WHERE document_version_id=? AND kind='child' AND status='retired' LIMIT ?",
          )
          .bind(versionId, limit)
          .all<{ id: string }>()
      ).results;
      if (!rows.length)
        return { state: 'pruned', verifiedRemoved: 0, citationsPreserved: true };
      await vectors.remove(rows.map((r) => r.id));
      const remaining = await vectors.present(rows.map((r) => r.id));
      if (remaining.length)
        return { state: 'deleting', verifiedRemoved: rows.length - remaining.length };
      for (let attempt = 0; attempt < 4; attempt++) {
        const budget = await db
          .prepare(
            "SELECT state_json,revision FROM knowledge_cloud_budget WHERE id='account'",
          )
          .first<{ state_json: string; revision: number }>();
        if (!budget)
          throw new AppError(429, 'FREE_TIER_PAUSED', 'Reconcile account usage first.');
        const eligible = (
          await db
            .prepare(
              "SELECT id FROM knowledge_chunks WHERE document_version_id=? AND kind='child' AND status='retired' LIMIT ?",
            )
            .bind(versionId, limit)
            .all<{ id: string }>()
        ).results.filter((r) => rows.some((old) => old.id === r.id));
        if (!eligible.length)
          return { state: 'pruned', verifiedRemoved: 0, citationsPreserved: true };
        const state = JSON.parse(budget.state_json),
          op = crypto.randomUUID();
        state.usage.vectorStoredDimensions = Math.max(
          0,
          (state.usage.vectorStoredDimensions || 0) -
            eligible.length * embeddings.dimensions,
        );
        state.lastCapacityOp = op;
        const ids = eligible.map((r) => r.id),
          placeholders = ids.map(() => '?').join(',');
        const result = await db.batch([
          db
            .prepare(
              "UPDATE knowledge_cloud_budget SET state_json=?,revision=revision+1 WHERE id='account' AND revision=?",
            )
            .bind(JSON.stringify(state), budget.revision),
          db
            .prepare(
              `UPDATE knowledge_chunks SET status='retired_vector_removed' WHERE id IN (${placeholders}) AND status='retired' AND EXISTS(SELECT 1 FROM knowledge_cloud_budget WHERE id='account' AND json_extract(state_json,'$.lastCapacityOp')=?) RETURNING id`,
            )
            .bind(...ids, op),
        ]);
        if (result[1].results.length)
          return {
            state: 'pruned',
            verifiedRemoved: result[1].results.length,
            citationsPreserved: true,
            reconcileProviderAnalytics: true,
          };
      }
      throw new AppError(
        429,
        'BUDGET_BUSY',
        'Deletion completed; retry capacity reconciliation.',
      );
    },
  };
}
