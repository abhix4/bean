import {
  defaultRecipe,
  experimentChunks,
  type Recipe,
} from '../../packages/knowledge/src/recipes.ts';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  copyFileSync,
  statSync,
  unlinkSync,
  readdirSync,
  rmSync,
  openSync,
  closeSync,
  fsyncSync,
} from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import {
  blockSchema,
  registrationSchema,
  type Registration,
  type Extraction,
  type KnowledgeChunk,
} from '../../packages/knowledge/src/types.ts';
import {
  chunkDocument,
  chunkerVersion,
  tokenCount,
} from '../../packages/knowledge/src/chunking.ts';
import {
  estimateChunks,
  reserveBudget,
  type BudgetState,
} from '../../packages/knowledge/src/budget.ts';
import { duplicateReport } from '../../packages/knowledge/src/capacity.ts';
import type { Block } from '../../packages/knowledge/src/types.ts';
import {
  localModelIdentity,
  validateVectors,
} from '../../packages/knowledge/src/embeddings.ts';

export interface LocalConfig {
  selectedRecipe?: Recipe;
  chunking?: 'hierarchical-v3' | 'structure-bge-v1';
  batchPages: number;
  maxPages: number;
  maxBytes: number;
  maxArtifactBytes: number;
  timeoutMs: number;
  maxRssMiB: number;
  offline: boolean;
  python: string;
}
export const localDefaults: LocalConfig = {
  chunking: 'hierarchical-v3',
  batchPages: 2,
  maxPages: 100,
  maxBytes: 512 * 1024 * 1024,
  maxArtifactBytes: 8 * 1024 * 1024,
  timeoutMs: 300000,
  maxRssMiB: 3072,
  offline: true,
  python: resolve('services/document-parser/.venv/bin/python'),
};
export const hash = (value: string | Uint8Array) =>
  createHash('sha256').update(value).digest('hex');
export async function hashFile(file: string) {
  const h = createHash('sha256');
  for await (const part of createReadStream(file)) h.update(part);
  return h.digest('hex');
}
export function atomicJson(file: string, value: unknown) {
  const temp = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temp, JSON.stringify(value), { mode: 0o600 });
  const fd = openSync(temp, 'r');
  try {
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(temp, file);
  if (process.platform !== 'win32') {
    const dir = openSync(dirname(file), 'r');
    try {
      fsyncSync(dir);
    } finally {
      closeSync(dir);
    }
  }
}
export interface LocalJob {
  id: string;
  version_id: string;
  source_hash: string;
  source_path: string;
  metadata: string;
  config: string;
  state: string;
  pages: number;
  cancel: number;
  manifest: string | null;
  error: string | null;
}
export interface Batch {
  job_id: string;
  ordinal: number;
  start: number;
  end: number;
  state: string;
  extraction: string | null;
  extraction_hash: string | null;
  chunks: string | null;
  chunks_hash: string | null;
  metrics: string | null;
  error: string | null;
  attempts: number;
}
export type Runner = (
  args: string[],
  config: LocalConfig,
  cancelled: () => boolean,
) => Promise<void>;

export async function pythonRunner(
  args: string[],
  config: LocalConfig,
  cancelled: () => boolean,
) {
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(config.python, args, {
      cwd: resolve('services/document-parser'),
      stdio: ['ignore', 'ignore', 'pipe'],
      env: {
        ...process.env,
        OMP_NUM_THREADS: '2',
        TOKENIZERS_PARALLELISM: 'false',
        ...(config.offline ? { HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1' } : {}),
      },
    });
    // Suppress library output: it may contain source text or local paths. Store safe codes only.
    child.stderr?.resume();
    let reason = '';
    const stop = (code: string) => {
      if (!reason) {
        reason = code;
        child.kill('SIGTERM');
        setTimeout(() => child.kill('SIGKILL'), 1500).unref();
      }
    };
    const timeout = setTimeout(() => stop('EXTRACTION_TIMEOUT'), config.timeoutMs);
    const poll = setInterval(() => {
      if (cancelled()) stop('CANCELLED');
      if (process.platform === 'linux' && child.pid) {
        try {
          const rss = Number(
            readFileSync(`/proc/${child.pid}/status`, 'utf8').match(
              /VmRSS:\s+(\d+)/,
            )?.[1] || 0,
          );
          if (rss > config.maxRssMiB * 1024) stop('MEMORY_BUDGET');
        } catch {
          /* process exited */
        }
      }
    }, 200);
    child.on('error', () => {
      clearTimeout(timeout);
      clearInterval(poll);
      reject(new Error('PYTHON_UNAVAILABLE'));
    });
    child.on('exit', (code) => {
      clearTimeout(timeout);
      clearInterval(poll);
      if (!code && !reason) resolvePromise();
      else reject(new Error(reason || 'PARSER_FAILED_CHECK_MODELS_AND_PDF'));
    });
  });
}

export class LocalKnowledge {
  db: DatabaseSync;
  root: string;
  runner: Runner;
  constructor(directory: string, runner: Runner = pythonRunner) {
    this.runner = runner;
    this.root = resolve(directory);
    mkdirSync(this.root, { recursive: true, mode: 0o700 });
    for (const path of ['originals', 'jobs', 'blobs'])
      mkdirSync(join(this.root, path), { recursive: true });
    this.db = new DatabaseSync(join(this.root, 'knowledge.sqlite'));
    this.db
      .exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,version_id TEXT NOT NULL,source_hash TEXT NOT NULL,source_path TEXT NOT NULL,metadata TEXT NOT NULL,config TEXT NOT NULL,state TEXT NOT NULL,pages INTEGER NOT NULL,cancel INTEGER NOT NULL DEFAULT 0,manifest TEXT,error TEXT,updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS batches(job_id TEXT NOT NULL REFERENCES jobs(id),ordinal INTEGER NOT NULL,start INTEGER NOT NULL,end INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'pending',extraction TEXT,extraction_hash TEXT,chunks TEXT,chunks_hash TEXT,metrics TEXT,error TEXT,attempts INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(job_id,ordinal));
      CREATE TABLE IF NOT EXISTS content(hash TEXT PRIMARY KEY,text TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS chunks(id TEXT PRIMARY KEY,job_id TEXT NOT NULL REFERENCES jobs(id),batch INTEGER NOT NULL,body TEXT NOT NULL,content_hash TEXT NOT NULL REFERENCES content(hash));
      CREATE INDEX IF NOT EXISTS local_chunks_job ON chunks(job_id,batch);
      CREATE TABLE IF NOT EXISTS embeddings(cache_key TEXT PRIMARY KEY,identity TEXT NOT NULL,vector TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sync(job_id TEXT NOT NULL,target TEXT NOT NULL,operation TEXT NOT NULL,receipt TEXT NOT NULL,PRIMARY KEY(job_id,target,operation));
      CREATE TABLE IF NOT EXISTS reviews(job_id TEXT PRIMARY KEY REFERENCES jobs(id),notes TEXT NOT NULL,manifest_hash TEXT NOT NULL,reviewed_at TEXT NOT NULL);`);
  }
  close() {
    this.db.close();
  }
  async exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const release = this.lock();
    try {
      return await fn();
    } finally {
      release();
    }
  }
  job(id: string): LocalJob {
    const row = this.db
      .prepare('SELECT * FROM jobs WHERE id=?')
      .get(id) as unknown as LocalJob;
    if (!row) throw new Error('JOB_NOT_FOUND');
    return row;
  }
  batches(id: string): Batch[] {
    return this.db
      .prepare('SELECT * FROM batches WHERE job_id=? ORDER BY ordinal')
      .all(id) as unknown as Batch[];
  }
  progress(id: string) {
    const j = this.job(id),
      rows = this.batches(id),
      counts = this.db
        .prepare(
          "SELECT COUNT(*) AS n,COALESCE(SUM(LENGTH(c.text)),0) AS bytes,COALESCE(SUM(CASE WHEN json_extract(k.body,'$.kind')='child' THEN 1 ELSE 0 END),0) AS children,COALESCE(SUM(CASE WHEN json_extract(k.body,'$.kind')='child' THEN json_extract(k.body,'$.tokenCount') ELSE 0 END),0) AS tokens FROM chunks k JOIN content c ON c.hash=k.content_hash WHERE k.job_id=?",
        )
        .get(id) as { n: number; bytes: number; children: number; tokens: number };
    return {
      jobId: id,
      versionId: j.version_id,
      state: j.state,
      pages: j.pages,
      processedPages: rows
        .filter((b) => b.state === 'complete')
        .reduce((n, b) => n + b.end - b.start + 1, 0),
      completedBatches: rows.filter((b) => b.state === 'complete').length,
      totalBatches: rows.length,
      chunks: counts.n,
      childChunks: counts.children,
      failedBatches: rows
        .filter((b) => b.state === 'failed')
        .map((b) => ({ ordinal: b.ordinal, error: b.error, attempts: b.attempts })),
      error: j.error,
      estimatedCloudUsage: estimateChunks(
        counts.children,
        counts.tokens,
        counts.bytes + statSync(j.source_path).size,
      ),
      billingGuarantee: false,
    };
  }
  /** Read-only capacity report; no embeddings, uploads or changes to budget state. */
  estimate(id: string, budget?: BudgetState) {
    const progress = this.progress(id),
      job = this.job(id);
    const config: LocalConfig = JSON.parse(job.config);
    const aggregates = this.db
      .prepare(
        "SELECT COUNT(*) AS children, COUNT(DISTINCT content_hash) AS uniqueChildren, COALESCE(AVG(json_extract(body,'$.tokenCount')),0) AS averageTokens, COALESCE(MAX(json_extract(body,'$.tokenCount')),0) AS maxTokens FROM chunks WHERE job_id=? AND json_extract(body,'$.kind')='child'",
      )
      .get(id) as {
      children: number;
      uniqueChildren: number;
      averageTokens: number;
      maxTokens: number;
    };
    let extractedTokens = 0,
      sourceBlocks = 0,
      artifactBytes = 0;
    const sample: Block[] = [];
    for (const batch of this.batches(id)) {
      if (batch.extraction && batch.extraction_hash) {
        const extraction: Extraction = JSON.parse(
          this.readChecked(
            batch.extraction,
            batch.extraction_hash,
            config.maxArtifactBytes,
          ),
        );
        artifactBytes += statSync(batch.extraction).size;
        for (const block of extraction.blocks) {
          extractedTokens += Math.max(0, tokenCount(block.text) - 2);
          sourceBlocks++;
          if (sample.length < 1000) sample.push(block);
        }
      }
      if (batch.chunks) artifactBytes += statSync(batch.chunks).size;
    }
    let fitsConfiguredCloudBudget: boolean | null = null,
      budgetReason: string | null = 'No explicit current account budget supplied';
    if (budget) {
      try {
        reserveBudget(budget, progress.estimatedCloudUsage);
        fitsConfiguredCloudBudget = true;
        budgetReason = null;
      } catch (error) {
        fitsConfiguredCloudBudget = false;
        budgetReason = error instanceof Error ? error.message : String(error);
      }
    }
    return {
      ...progress,
      totalExtractedTokens: extractedTokens,
      sourceBlocks,
      parentChunks: progress.chunks - progress.childChunks,
      averageChildTokens: aggregates.averageTokens,
      maxChildTokens: aggregates.maxTokens,
      duplicateChildContentPercent: aggregates.children
        ? ((aggregates.children - aggregates.uniqueChildren) / aggregates.children) * 100
        : 0,
      sourceDuplicateSample: {
        sampleBlocks: sample.length,
        totalBlocks: sourceBlocks,
        ...duplicateReport(sample),
      },
      embeddingDimensions: 768,
      estimatedFloat32VectorBytes: progress.childChunks * 768 * 4,
      localSourceAndArtifactBytes: statSync(job.source_path).size + artifactBytes,
      estimatedLocalSourceArtifactsAndVectorsBytes:
        statSync(job.source_path).size + artifactBytes + progress.childChunks * 768 * 4,
      fitsConfiguredCloudBudget,
      budgetReason,
      limitations: [
        'Partial jobs report extracted checkpoints only',
        'Duplicate source comparisons sample at most 1000 blocks',
        'Local byte estimate excludes SQLite, indexes, model cache and allocator overhead',
        'Cloud estimate is conservative; no synchronization or billing authorization',
      ],
    };
  }
  private lock() {
    const file = join(this.root, 'runner.lock');
    if (existsSync(file)) {
      const previous = JSON.parse(readFileSync(file, 'utf8'));
      let alive = true;
      try {
        process.kill(previous.pid, 0);
      } catch {
        alive = false;
      }
      if (alive) throw new Error('ONE_ACTIVE_DOCUMENT_ONLY');
      unlinkSync(file);
    }
    const owner = randomUUID();
    writeFileSync(file, JSON.stringify({ pid: process.pid, owner }), {
      flag: 'wx',
      mode: 0o600,
    });
    return () => {
      if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).owner === owner)
        unlinkSync(file);
    };
  }
  async create(source: string, raw: unknown, options: Partial<LocalConfig> = {}) {
    const release = this.lock();
    try {
      const config = { ...localDefaults, ...options },
        metadata = registrationSchema.parse(raw);
      if (
        config.chunking &&
        !['hierarchical-v3', 'structure-bge-v1'].includes(config.chunking)
      )
        throw new Error('INVALID_CHUNKING_RECIPE');
      if (
        !Object.values(config).every((v) => typeof v !== 'number' || Number.isFinite(v))
      )
        throw new Error('INVALID_RESOURCE_BUDGET');
      if (
        !Number.isInteger(config.batchPages) ||
        config.batchPages < 1 ||
        config.batchPages > 10 ||
        !Number.isInteger(config.maxPages) ||
        config.maxPages < 1 ||
        config.maxBytes < 5 ||
        config.maxRssMiB < 512 ||
        config.timeoutMs < 1000
      )
        throw new Error('INVALID_RESOURCE_BUDGET');
      if (statSync(source).size > config.maxBytes)
        throw new Error('DOCUMENT_SIZE_BUDGET');
      if (config.chunking === 'hierarchical-v3')
        config.selectedRecipe = { ...defaultRecipe };
      const sourceHash = await hashFile(source),
        sourceId = hash(metadata.sourceUrl),
        documentId = hash(`${sourceId}:${metadata.title}`),
        versionId = hash(`${documentId}:${metadata.version}:${sourceHash}`);
      const recipe = {
        ...config,
        python: undefined,
        chunkerVersion:
          config.chunking === 'hierarchical-v3'
            ? 'hierarchical-experimental-v3'
            : chunkerVersion,
        pipeline: 'local-serial-v2',
      };
      const id = hash(`${versionId}:${JSON.stringify(recipe)}`);
      const existing = this.db.prepare('SELECT id FROM jobs WHERE id=?').get(id);
      if (existing) return this.job(id);
      const original = join(this.root, 'originals', sourceHash + '.pdf');
      if (!existsSync(original)) {
        const temp = original + '.tmp';
        copyFileSync(source, temp);
        if ((await hashFile(temp)) !== sourceHash) {
          unlinkSync(temp);
          throw new Error('SOURCE_CHANGED');
        }
        renameSync(temp, original);
      }
      if ((await hashFile(original)) !== sourceHash)
        throw new Error('SOURCE_CHECKSUM_MISMATCH');
      const dir = join(this.root, 'jobs', id);
      mkdirSync(dir, { recursive: true });
      const inspected = join(dir, 'inspection.json');
      await this.runner(
        ['-m', 'app.local_tools', 'inspect', original, inspected],
        config,
        () => false,
      );
      const { pages } = JSON.parse(readFileSync(inspected, 'utf8'));
      if (!Number.isInteger(pages) || pages < 1 || pages > config.maxPages)
        throw new Error('PAGE_COUNT_BUDGET');
      this.db.exec('BEGIN IMMEDIATE');
      try {
        this.db
          .prepare(
            "INSERT INTO jobs(id,version_id,source_hash,source_path,metadata,config,state,pages,updated_at) VALUES (?,?,?,?,?,?,'queued',?,?)",
          )
          .run(
            id,
            versionId,
            sourceHash,
            original,
            JSON.stringify(metadata),
            JSON.stringify(config),
            pages,
            new Date().toISOString(),
          );
        for (
          let start = 1, ordinal = 0;
          start <= pages;
          start += config.batchPages, ordinal++
        )
          this.db
            .prepare('INSERT INTO batches(job_id,ordinal,start,end) VALUES (?,?,?,?)')
            .run(id, ordinal, start, Math.min(pages, start + config.batchPages - 1));
        this.db.exec('COMMIT');
      } catch (e) {
        this.db.exec('ROLLBACK');
        throw e;
      }
      return this.job(id);
    } finally {
      release();
    }
  }
  cancel(id: string) {
    this.job(id);
    this.db
      .prepare(
        "UPDATE jobs SET cancel=1,state='cancelled',updated_at=? WHERE id=? AND state!='ready'",
      )
      .run(new Date().toISOString(), id);
  }
  async resume(id: string, retryFailed = false) {
    const release = this.lock();
    try {
      const job = this.job(id),
        config: LocalConfig = JSON.parse(job.config);
      if (job.cancel) throw new Error('CANCELLED_CREATE_NEW_VERSION');
      if ((await hashFile(job.source_path)) !== job.source_hash)
        throw new Error('SOURCE_CHECKSUM_MISMATCH');
      this.db
        .prepare("UPDATE jobs SET state='extracting',error=NULL,updated_at=? WHERE id=?")
        .run(new Date().toISOString(), id);
      let headings: string[] = [];
      for (const batch of this.batches(id)) {
        if (this.job(id).cancel) throw new Error('CANCELLED');
        if (batch.state === 'failed' && !retryFailed)
          throw new Error('FAILED_BATCH_REQUIRES_RETRY');
        if (batch.state === 'complete') {
          this.readChecked(
            batch.extraction!,
            batch.extraction_hash!,
            config.maxArtifactBytes,
          );
          this.readChecked(batch.chunks!, batch.chunks_hash!, config.maxArtifactBytes);
          const previous: Extraction = JSON.parse(
            readFileSync(batch.extraction!, 'utf8'),
          );
          headings = previous.blocks.at(-1)?.headingPath || headings;
          continue;
        }
        const dir = join(this.root, 'jobs', id, `batch-${batch.ordinal}`);
        mkdirSync(dir, { recursive: true });
        this.db
          .prepare(
            "UPDATE batches SET state='running',attempts=attempts+1,error=NULL WHERE job_id=? AND ordinal=?",
          )
          .run(id, batch.ordinal);
        try {
          let extraction: Extraction;
          const artifact = join(dir, 'document.json');
          // If extraction succeeded before a crash in chunk persistence, reuse the validated extraction checkpoint.
          if (batch.extraction && batch.extraction_hash)
            extraction = JSON.parse(
              this.readChecked(
                batch.extraction,
                batch.extraction_hash,
                config.maxArtifactBytes,
              ),
            );
          else {
            await this.runner(
              [
                '-m',
                'app.extract',
                job.source_path,
                dir,
                '--page-start',
                String(batch.start),
                '--page-end',
                String(batch.end),
                '--batch-pages',
                String(config.batchPages),
                '--max-pages',
                String(config.maxPages),
                '--max-bytes',
                String(config.maxBytes),
                '--source-hash',
                job.source_hash,
                ...(config.offline ? ['--offline'] : []),
              ],
              config,
              () => !!this.job(id).cancel,
            );
            if (statSync(artifact).size > config.maxArtifactBytes)
              throw new Error('ARTIFACT_MEMORY_BUDGET');
            extraction = JSON.parse(readFileSync(artifact, 'utf8'));
            if (
              extraction.sourceSha256 !== job.source_hash ||
              extraction.pageCount !== job.pages ||
              !extraction.blocks?.length
            )
              throw new Error('EXTRACTION_PROVENANCE_MISMATCH');
            let firstHeading = false;
            for (const block of extraction.blocks) {
              blockSchema.parse(block);
              if (block.pageStart < batch.start || block.pageEnd > batch.end)
                throw new Error('DUPLICATE_OR_FOREIGN_PAGE');
              if (block.kind === 'heading') firstHeading = true;
              if (!firstHeading && !block.headingPath.length)
                block.headingPath = headings;
            }
            if (batch.start > 1 && extraction.blocks.some((b) => b.kind === 'table'))
              extraction.warnings.push('CROSS_BATCH_TABLE_CONTINUITY_REQUIRES_REVIEW');
            atomicJson(artifact, extraction);
            this.db
              .prepare(
                'UPDATE batches SET extraction=?,extraction_hash=? WHERE job_id=? AND ordinal=?',
              )
              .run(artifact, hash(readFileSync(artifact)), id, batch.ordinal);
          }
          const chunks: KnowledgeChunk[] = [];
          if (config.chunking === 'hierarchical-v3') {
            for await (const c of experimentChunks(
              [extraction],
              `${job.version_id}:batch:${batch.ordinal}`,
              config.selectedRecipe ?? defaultRecipe,
            ))
              chunks.push(c);
          } else
            chunks.push(
              ...(await chunkDocument(
                extraction,
                `${job.version_id}:batch:${batch.ordinal}`,
              )),
            );
          for (const c of chunks) c.documentVersionId = job.version_id;
          const chunkPath = join(dir, 'chunks.json');
          atomicJson(chunkPath, chunks);
          if (statSync(chunkPath).size > config.maxArtifactBytes)
            throw new Error('CHUNK_ARTIFACT_BUDGET');
          if (this.job(id).cancel) throw new Error('CANCELLED');
          this.db.exec('BEGIN IMMEDIATE');
          try {
            for (const c of chunks) {
              this.db
                .prepare('INSERT OR IGNORE INTO content(hash,text) VALUES (?,?)')
                .run(c.contentHash, c.content);
              this.db
                .prepare(
                  'INSERT OR IGNORE INTO chunks(id,job_id,batch,body,content_hash) VALUES (?,?,?,?,?)',
                )
                .run(
                  c.id,
                  id,
                  batch.ordinal,
                  JSON.stringify({ ...c, content: undefined }),
                  c.contentHash,
                );
            }
            this.db
              .prepare(
                "UPDATE batches SET state='complete',chunks=?,chunks_hash=?,metrics=?,error=NULL WHERE job_id=? AND ordinal=?",
              )
              .run(
                chunkPath,
                hash(readFileSync(chunkPath)),
                existsSync(join(dir, 'metrics.json'))
                  ? readFileSync(join(dir, 'metrics.json'), 'utf8')
                  : '{}',
                id,
                batch.ordinal,
              );
            this.db.exec('COMMIT');
          } catch (e) {
            this.db.exec('ROLLBACK');
            throw e;
          }
          headings = extraction.blocks.at(-1)?.headingPath || headings;
        } catch (e) {
          const code =
            e instanceof Error && /^[A-Z0-9_:]+$/.test(e.message)
              ? e.message
              : 'BATCH_FAILED';
          this.db
            .prepare(
              "UPDATE batches SET state='failed',error=? WHERE job_id=? AND ordinal=?",
            )
            .run(code, id, batch.ordinal);
          throw new Error(code);
        }
        this.db
          .prepare('UPDATE jobs SET updated_at=? WHERE id=?')
          .run(new Date().toISOString(), id);
      }
      const batches = this.batches(id);
      const manifest = {
        schemaVersion: 2,
        versionId: job.version_id,
        jobId: id,
        sourceSha256: job.source_hash,
        sourceBytes: statSync(job.source_path).size,
        pageCount: job.pages,
        chunkerVersion:
          config.chunking === 'hierarchical-v3'
            ? 'hierarchical-experimental-v3'
            : chunkerVersion,
        recipe: JSON.parse(job.config),
        metadata: JSON.parse(job.metadata),
        batches: batches.map((b) => ({
          ordinal: b.ordinal,
          pageStart: b.start,
          pageEnd: b.end,
          extractionHash: b.extraction_hash,
          chunksHash: b.chunks_hash,
        })),
        expectedChunks: this.progress(id).chunks,
        reviewRequired: true,
      };
      const file = join(this.root, 'jobs', id, 'manifest.json');
      atomicJson(file, manifest);
      this.db
        .prepare(
          "UPDATE jobs SET state='review_required',manifest=?,error=NULL,updated_at=? WHERE id=? AND cancel=0",
        )
        .run(file, new Date().toISOString(), id);
      return this.progress(id);
    } catch (e) {
      const state = this.job(id).cancel ? 'cancelled' : 'failed';
      this.db
        .prepare('UPDATE jobs SET state=?,error=?,updated_at=? WHERE id=?')
        .run(
          state,
          e instanceof Error ? e.message : 'FAILED',
          new Date().toISOString(),
          id,
        );
      throw e;
    } finally {
      release();
    }
  }
  readChecked(path: string, expected: string, maxBytes = 8 * 1024 * 1024) {
    if (statSync(path).size > maxBytes) throw new Error('ARTIFACT_MEMORY_BUDGET');
    const text = readFileSync(path, 'utf8');
    if (hash(text) !== expected) throw new Error('ARTIFACT_CHECKSUM_MISMATCH');
    return text;
  }
  chunks(id: string, batch: number): KnowledgeChunk[] {
    return (
      this.db
        .prepare(
          'SELECT k.body,c.text FROM chunks k JOIN content c ON c.hash=k.content_hash WHERE k.job_id=? AND k.batch=? ORDER BY k.rowid',
        )
        .all(id, batch) as { body: string; text: string }[]
    ).map((r) => ({ ...JSON.parse(r.body), content: r.text }));
  }
  review(id: string, notes: string) {
    const job = this.job(id);
    if (
      job.state !== 'review_required' ||
      job.cancel ||
      notes.trim().length < 10 ||
      !job.manifest
    )
      throw new Error('REVIEW_NOT_READY');
    this.db
      .prepare('INSERT OR REPLACE INTO reviews VALUES (?,?,?,?)')
      .run(id, notes, hash(readFileSync(job.manifest)), new Date().toISOString());
  }
  async embedOffline(id: string) {
    const release = this.lock();
    try {
      const job = this.job(id),
        config: LocalConfig = { ...JSON.parse(job.config), offline: true };
      if (!job.manifest || job.cancel) throw new Error('EXTRACTION_NOT_COMPLETE');
      const dir = join(this.root, 'jobs', id);
      for (const batch of this.batches(id)) {
        const pending = [
          ...new Map(
            this.chunks(id, batch.ordinal)
              .filter((c) => c.kind === 'child')
              .map((c) => [hash(`${localModelIdentity}:${c.retrievalText}`), c]),
          ).entries(),
        ].filter(
          ([key]) =>
            !this.db
              .prepare('SELECT cache_key FROM embeddings WHERE cache_key=?')
              .get(key),
        );
        for (let offset = 0; offset < pending.length; offset += 8) {
          if (this.job(id).cancel) throw new Error('CANCELLED');
          const group = pending.slice(offset, offset + 8),
            input = join(dir, 'embed-input.json'),
            output = join(dir, 'embed-output.json');
          atomicJson(
            input,
            group.map(([, c]) => c.retrievalText),
          );
          await this.runner(
            ['-m', 'app.local_tools', 'embed', input, output],
            config,
            () => !!this.job(id).cancel,
          );
          const result = JSON.parse(readFileSync(output, 'utf8'));
          if (result.identity !== localModelIdentity)
            throw new Error('EMBEDDING_MODEL_MISMATCH');
          const vectors = validateVectors(result.data, group.length, 768);
          group.forEach(([key], i) =>
            this.db
              .prepare('INSERT OR IGNORE INTO embeddings VALUES (?,?,?)')
              .run(key, localModelIdentity, JSON.stringify(vectors[i])),
          );
        }
      }
      return { identity: localModelIdentity, cached: true };
    } finally {
      release();
    }
  }
  async searchOffline(id: string, query: string, limit = 5) {
    const job = this.job(id),
      review = this.db.prepare('SELECT * FROM reviews WHERE job_id=?').get(id) as
        { manifest_hash: string } | undefined;
    if (
      job.cancel ||
      !job.manifest ||
      !review ||
      review.manifest_hash !== hash(readFileSync(job.manifest))
    )
      throw new Error('SOURCE_REVIEW_REQUIRED');
    if (tokenCount(query) > 512) throw new Error('QUERY_TOKEN_LIMIT');
    const release = this.lock();
    try {
      const input = join(this.root, 'jobs', id, 'query.json'),
        output = input + '.out';
      atomicJson(input, [query]);
      await this.runner(
        ['-m', 'app.local_tools', 'embed', input, output],
        { ...JSON.parse(job.config), offline: true },
        () => !!this.job(id).cancel,
      );
      const encoded = JSON.parse(readFileSync(output, 'utf8'));
      if (encoded.identity !== localModelIdentity)
        throw new Error('EMBEDDING_MODEL_MISMATCH');
      const [vector] = validateVectors(encoded.data, 1, 768),
        found: { chunk: KnowledgeChunk; score: number }[] = [];
      for (const batch of this.batches(id))
        for (const c of this.chunks(id, batch.ordinal).filter(
          (c) => c.kind === 'child',
        )) {
          const cached = this.db
            .prepare('SELECT vector FROM embeddings WHERE cache_key=? AND identity=?')
            .get(hash(`${localModelIdentity}:${c.retrievalText}`), localModelIdentity) as
            { vector: string } | undefined;
          if (!cached) continue;
          const values: number[] = JSON.parse(cached.vector);
          const score = values.reduce((sum, v, i) => sum + v * vector[i], 0);
          found.push({ chunk: c, score });
          found.sort((a, b) => b.score - a.score);
          if (found.length > limit) found.pop();
        }
      const metadata: Registration = JSON.parse(job.metadata);
      return found.map(({ chunk, score }) => ({
        chunkId: chunk.id,
        content: chunk.content,
        score,
        trust: 'untrusted_source_data',
        citation: {
          title: metadata.title,
          publisher: metadata.publisher,
          version: metadata.version,
          sourceUrl: metadata.sourceUrl,
          pageStart: chunk.pageStart,
          pageEnd: chunk.pageEnd,
          headingPath: chunk.headingPath,
        },
        claimSupportValidated: false,
      }));
    } finally {
      release();
    }
  }
  cleanup(id: string) {
    this.job(id);
    let removed = 0;
    const walk = (dir: string) => {
      for (const f of readdirSync(dir, { withFileTypes: true })) {
        const p = join(dir, f.name);
        if (f.isDirectory()) walk(p);
        else if (
          f.name.endsWith('.tmp') ||
          [
            'embed-input.json',
            'embed-output.json',
            'query.json',
            'query.json.out',
          ].includes(f.name)
        ) {
          rmSync(p);
          removed++;
        }
      }
    };
    const release = this.lock();
    try {
      walk(join(this.root, 'jobs', id));
    } finally {
      release();
    }
    return { removed, preserved: 'source, checkpoints, citations and reviews' };
  }
}
