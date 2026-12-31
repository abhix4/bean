import { knowledgeEndpoint } from './endpoint.ts';
import { readFileSync, statSync, openSync, readSync, closeSync } from 'node:fs';
import { hash, hashFile, LocalKnowledge } from './local.ts';
import {
  cloudModelIdentity,
  localModelIdentity,
} from '../../packages/knowledge/src/embeddings.ts';

export async function syncLocal(
  local: LocalKnowledge,
  jobId: string,
  target: string,
  token?: string,
  acceptUncertain = false,
) {
  return local.exclusive(() =>
    syncUnlocked(local, jobId, target, token, acceptUncertain),
  );
}
async function syncUnlocked(
  local: LocalKnowledge,
  jobId: string,
  target: string,
  token?: string,
  acceptUncertain = false,
) {
  const url = knowledgeEndpoint(target);
  const job = local.job(jobId);
  if ((await hashFile(job.source_path)) !== job.source_hash)
    throw new Error('SOURCE_CHECKSUM_MISMATCH');
  if (!job.manifest || job.cancel) throw new Error('LOCAL_EXTRACTION_NOT_COMPLETE');
  const auth: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const base = new URL('/api/admin/knowledge/', url).href;
  const call = async (
    path: string,
    body?: unknown,
    method = 'POST',
    extra: Record<string, string> = {},
  ) => {
    const bytes = body instanceof Uint8Array;
    const response = await fetch(new URL(path, base), {
      method,
      redirect: 'error',
      headers: {
        ...auth,
        ...(bytes
          ? { 'Content-Type': 'application/octet-stream' }
          : { 'Content-Type': 'application/json' }),
        ...extra,
      },
      ...(body === undefined
        ? {}
        : { body: bytes ? new Uint8Array(body) : JSON.stringify(body) }),
      signal: AbortSignal.timeout(180000),
    });
    const result = (await response.json()) as {
      error?: { code: string; message: string };
    };
    if (!response.ok)
      throw new Error(
        `${result.error?.code || 'SYNC_FAILED'}:${result.error?.message || response.status}`,
      );
    return result as Record<string, unknown>;
  };
  // Only the start receipt is shared across attempts. A restored server may
  // allocate a new session for the same job and origin.
  let sessionId = '';
  const operationKey = (operation: string) =>
    operation === 'start' ? operation : sessionId + ':' + operation;
  const checkpoint = (operation: string) =>
    local.db
      .prepare('SELECT receipt FROM sync WHERE job_id=? AND target=? AND operation=?')
      .get(jobId, url.origin, operationKey(operation)) as { receipt: string } | undefined;
  const saved = (operation: string, receipt: unknown) =>
    local.db
      .prepare('INSERT OR REPLACE INTO sync VALUES (?,?,?,?)')
      .run(jobId, url.origin, operationKey(operation), JSON.stringify(receipt));
  const once = async (operation: string, fn: () => Promise<Record<string, unknown>>) => {
    if (local.job(jobId).cancel) throw new Error('CANCELLED');
    const old = checkpoint(operation);
    if (old) return JSON.parse(old.receipt);
    const result = await fn();
    saved(operation, result);
    return result;
  };
  const partBytes = 1024 * 1024,
    parts = (file: string) => Math.ceil(statSync(file).size / partBytes);
  const batches = local.batches(jobId),
    files = [
      ...batches.flatMap((b) => [
        { file: b.extraction!, label: `batch-${b.ordinal}-extraction` },
        { file: b.chunks!, label: `batch-${b.ordinal}-chunks` },
      ]),
      { file: job.manifest, label: 'local-manifest' },
    ];
  let children = 0;
  for (const b of batches) {
    if (b.state !== 'complete') throw new Error('BATCH_INCOMPLETE');
    local.readChecked(b.extraction!, b.extraction_hash!);
    local.readChecked(b.chunks!, b.chunks_hash!);
    children += local.chunks(jobId, b.ordinal).filter((c) => c.kind === 'child').length;
  }
  try {
    const started = await call('sync', {
      metadata: JSON.parse(job.metadata),
      sourceSha256: job.source_hash,
      manifestHash: hash(readFileSync(job.manifest!)),
      expectedChunks: local.progress(jobId).chunks,
      expectedChildren: children,
      expectedParts: parts(job.source_path),
      expectedArtifacts: files.reduce((n, f) => n + parts(f.file), 0),
      sourceBytes: statSync(job.source_path).size,
    });
    if (
      typeof started.sessionId !== 'string' ||
      !/^[a-f0-9-]{36}$/.test(started.sessionId) ||
      started.versionId !== job.version_id
    )
      throw new Error('INVALID_SYNC_SESSION');
    const id = started.sessionId;
    sessionId = id;
    saved('start', started);
    if (![cloudModelIdentity, localModelIdentity].includes(String(started.model)))
      throw new Error('UNSUPPORTED_SERVER_EMBEDDING_IDENTITY');
    const complete = (result: Record<string, unknown>) => {
      local.db
        .prepare(
          "UPDATE jobs SET state='review_required',error=NULL,updated_at=? WHERE id=? AND cancel=0",
        )
        .run(new Date().toISOString(), jobId);
      return {
        ...result,
        versionId: started.versionId,
        model: started.model,
        publication:
          'requires explicit cloud administrator review; no automatic approval',
      };
    };
    if (started.state === 'complete')
      return complete({ state: 'complete', reviewRequired: true });
    const sendFile = async (
      file: string,
      kind: string,
      offset: number,
      label: string,
    ) => {
      const fd = openSync(file, 'r');
      try {
        for (let i = 0; i < parts(file); i++) {
          const size = Math.min(partBytes, statSync(file).size - i * partBytes),
            bytes = Buffer.alloc(size);
          let read = 0;
          while (read < size) {
            const n = readSync(fd, bytes, read, size - read, i * partBytes + read);
            if (!n) throw new Error('SOURCE_CHANGED');
            read += n;
          }
          const ordinal = offset + i;
          await once(`${kind}-${ordinal}`, () =>
            call(`sync/${id}/${kind}/${ordinal}`, bytes, 'PUT', {
              'X-Content-SHA256': hash(bytes),
              'X-Artifact-Label': `${label}-part-${i}`,
            }),
          );
        }
      } finally {
        closeSync(fd);
      }
    };
    await sendFile(job.source_path, 'source', 0, 'source');
    let artifactOffset = 0;
    for (const f of files) {
      await sendFile(f.file, 'artifact', artifactOffset, f.label);
      artifactOffset += parts(f.file);
    }
    let ordinal = 0;
    for (const batch of batches) {
      const chunks = local.chunks(jobId, batch.ordinal);
      for (let i = 0; i < chunks.length; i += 2, ordinal++) {
        const batchOrdinal = ordinal;
        await once(`chunks-${ordinal}`, () =>
          call(
            `sync/${id}/chunks/${batchOrdinal}`,
            {
              chunks: chunks
                .slice(i, i + 2)
                .map((c) =>
                  Object.fromEntries(
                    Object.entries(c).filter(([key]) =>
                      [
                        'id',
                        'documentVersionId',
                        'parentChunkId',
                        'kind',
                        'content',
                        'retrievalText',
                        'headingPath',
                        'pageStart',
                        'pageEnd',
                        'printedPageLabel',
                        'blockIds',
                        'contentHash',
                        'tokenCount',
                      ].includes(key),
                    ),
                  ),
                ),
            },
            'PUT',
          ),
        );
        // Visibility polling never repeats successful embeddings/mutations, and remains interruptible.
        if (!checkpoint(`index-${ordinal}`)) {
          for (let poll = 0; ; poll++) {
            if (local.job(jobId).cancel) {
              await call(`sync/${id}/cancel`);
              throw new Error('CANCELLED');
            }
            const result = await call(`sync/${id}/index/${ordinal}`, { acceptUncertain });
            if (result.state === 'verified') {
              saved(`index-${ordinal}`, result);
              break;
            }
            if (result.uncertain) throw new Error('UNCERTAIN_INDEX_MUTATION');
            if (poll >= 15) throw new Error('VECTOR_VISIBILITY_PENDING_RESUME_SYNC');
            await new Promise((r) => setTimeout(r, 2000));
          }
        }
      }
    }
    const result = await once('finish', async () => {
      const finished = await call(`sync/${id}/finish`);
      if (finished.state !== 'complete') throw new Error('SYNC_INCOMPLETE');
      return finished;
    });
    return complete(result);
  } catch (e) {
    const code = e instanceof Error ? e.message : 'SYNC_FAILED';
    local.db
      .prepare('UPDATE jobs SET state=?,error=?,updated_at=? WHERE id=? AND cancel=0')
      .run(
        /FREE_TIER|BUDGET|UNCERTAIN|VISIBILITY/.test(code) ? 'paused' : 'sync_failed',
        code,
        new Date().toISOString(),
        jobId,
      );
    throw e;
  }
}

export async function cloudCommand(
  local: LocalKnowledge,
  jobId: string,
  target: string,
  command: 'cancel' | 'status',
  token?: string,
) {
  const origin = knowledgeEndpoint(target).origin;
  const row = local.db
    .prepare("SELECT receipt FROM sync WHERE job_id=? AND target=? AND operation='start'")
    .get(jobId, origin) as { receipt: string } | undefined;
  if (!row) return { cloud: 'not synchronized' };
  const { sessionId } = JSON.parse(row.receipt);
  const response = await fetch(
    new URL(
      `/api/admin/knowledge/sync/${sessionId}${command === 'cancel' ? '/cancel' : ''}`,
      origin,
    ),
    {
      redirect: 'error',
      signal: AbortSignal.timeout(180000),
      method: command === 'cancel' ? 'POST' : 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  );
  if (!response.ok)
    throw new Error(`CLOUD_${command.toUpperCase()}_FAILED:${response.status}`);
  return response.json();
}
