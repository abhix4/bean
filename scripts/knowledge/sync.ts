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
  const url = new URL(target);
  if (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname))
    throw new Error('USE_HTTPS');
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
  const checkpoint = (operation: string) =>
    local.db
      .prepare('SELECT receipt FROM sync WHERE job_id=? AND target=? AND operation=?')
      .get(jobId, url.origin, operation) as { receipt: string } | undefined;
  const saved = (operation: string, receipt: unknown) =>
    local.db
      .prepare('INSERT OR REPLACE INTO sync VALUES (?,?,?,?)')
      .run(jobId, url.origin, operation, JSON.stringify(receipt));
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
    saved('start', started);
    const id = String(started.sessionId);
    if (![cloudModelIdentity, localModelIdentity].includes(String(started.model)))
      throw new Error('UNSUPPORTED_SERVER_EMBEDDING_IDENTITY');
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
            if (poll >= 15) throw new Error('VECTOR_VISIBILITY_PENDING_RESUME_SYNC');
            await new Promise((r) => setTimeout(r, 2000));
          }
        }
      }
    }
    const result = await once('finish', () => call(`sync/${id}/finish`));
    local.db
      .prepare(
        "UPDATE jobs SET state='review_required',error=NULL,updated_at=? WHERE id=? AND cancel=0",
      )
      .run(new Date().toISOString(), jobId);
    return {
      ...result,
      versionId: started.versionId,
      model: started.model,
      publication: 'requires explicit cloud administrator review; no automatic approval',
    };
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
  const checked = new URL(target);
  if (
    checked.protocol !== 'https:' &&
    !['127.0.0.1', 'localhost'].includes(checked.hostname)
  )
    throw new Error('USE_HTTPS');
  const origin = new URL(target).origin;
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
      method: command === 'cancel' ? 'POST' : 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  );
  if (!response.ok)
    throw new Error(`CLOUD_${command.toUpperCase()}_FAILED:${response.status}`);
  return response.json();
}
