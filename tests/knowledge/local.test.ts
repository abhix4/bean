import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  LocalKnowledge,
  hash,
  atomicJson,
  type LocalConfig,
} from '../../scripts/knowledge/local';
import {
  freshBudget,
  reserveBudget,
  BudgetPause,
} from '../../packages/knowledge/src/budget';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
const metadata = {
  title: 'Synthetic local state tests',
  publisher: 'Test fixtures',
  sourceType: 'patient_education',
  sourceUrl: 'https://example.org/local',
  license: 'CC0 synthetic fixture',
  licenseUrl: 'https://example.org/license',
  version: 'v1',
  rightsConfirmed: true,
  containsPatientData: false,
};
function fixture(pages = 25) {
  const root = mkdtempSync(join(tmpdir(), 'bean-local-test-'));
  dirs.push(root);
  const file = join(root, 'source.pdf');
  writeFileSync(file, '%PDF-synthetic fixture, parser mocked');
  const calls: number[] = [];
  let fail = -1;
  const runner = async (args: string[], _: LocalConfig, cancelled: () => boolean) => {
    if (args[2] === 'inspect') {
      atomicJson(args[4], { pages, bytes: 42 });
      return;
    }
    const start = Number(args[args.indexOf('--page-start') + 1]),
      end = Number(args[args.indexOf('--page-end') + 1]);
    calls.push(start);
    if (fail === start) throw new Error('SIMULATED_BATCH_FAILURE');
    if (cancelled()) throw new Error('CANCELLED');
    mkdirSync(args[3], { recursive: true });
    atomicJson(join(args[3], 'document.json'), {
      schemaVersion: 1,
      sourceSha256: args[args.indexOf('--source-hash') + 1],
      parser: 'synthetic-mocked',
      pageCount: pages,
      blocks: Array.from({ length: end - start + 1 }, (_, i) => ({
        id: `page-${start + i}`,
        kind: 'text',
        text: `Synthetic canonical page ${start + i}: 2.5 mg/dL with its exception retained.`,
        headingPath: ['Synthetic heading'],
        pageStart: start + i,
        pageEnd: start + i,
      })),
      warnings: [],
    });
  };
  const store = new LocalKnowledge(root, runner);
  return {
    root,
    file,
    calls,
    store,
    runner,
    setFail: (n: number) => {
      fail = n;
    },
  };
}
describe('durable local ingestion', () => {
  it('uses hierarchical v3 for new ingestion and preserves explicit legacy rollback', async () => {
    const f = fixture(1);
    const runner = async (
      args: string[],
      config: LocalConfig,
      cancelled: () => boolean,
    ) => {
      await f.runner(args, config, cancelled);
      if (args[2] !== 'inspect') {
        const path = join(args[3], 'document.json'),
          ex = JSON.parse(readFileSync(path, 'utf8'));
        ex.blocks[0].text =
          'A long source sentence with its qualification retained. '.repeat(100);
        atomicJson(path, ex);
      }
    };
    f.store.close();
    const store = new LocalKnowledge(f.root, runner);
    const job = await store.create(f.file, metadata);
    await store.resume(job.id);
    const manifest = JSON.parse(readFileSync(store.job(job.id).manifest!, 'utf8'));
    expect(manifest.chunkerVersion).toBe('hierarchical-experimental-v3');
    expect(store.progress(job.id).chunks).toBeGreaterThan(2);
    const legacy = await store.create(f.file, metadata, { chunking: 'structure-bge-v1' });
    expect(legacy.id).not.toBe(job.id);
    await expect(store.resume(legacy.id)).rejects.toThrow(
      'SOURCE_BLOCK_EXCEEDS_EMBEDDING_LIMIT',
    );
    store.close();
  });
  it('does not retain the 200-chunk proof-of-concept limit', async () => {
    const f = fixture(101),
      job = await f.store.create(f.file, metadata, { batchPages: 1, maxPages: 101 });
    expect((await f.store.resume(job.id)).chunks).toBe(202);
    f.store.close();
  });
  it('estimates extracted content and budgets without running embeddings or modifying budget state', async () => {
    const f = fixture(3),
      job = await f.store.create(f.file, metadata);
    await f.store.resume(job.id);
    const before = [...f.calls],
      budget = freshBudget();
    budget.observedAt = new Date().toISOString();
    const saved = JSON.stringify(budget),
      estimate = f.store.estimate(job.id, budget);
    expect(estimate.sourceBlocks).toBe(3);
    expect(estimate.totalExtractedTokens).toBeGreaterThan(0);
    expect(estimate.embeddingDimensions).toBe(768);
    expect(estimate.estimatedFloat32VectorBytes).toBe(estimate.childChunks * 768 * 4);
    expect(estimate.fitsConfiguredCloudBudget).toBe(true);
    expect(JSON.stringify(budget)).toBe(saved);
    expect(f.calls).toEqual(before);
    expect(f.store.estimate(job.id).fitsConfiguredCloudBudget).toBeNull();
    f.store.close();
  });
  it('processes beyond 20 pages and reopens SQLite without repeating successful batches', async () => {
    const f = fixture(),
      job = await f.store.create(f.file, metadata, { batchPages: 2, maxPages: 100 });
    const progress = await f.store.resume(job.id);
    expect(progress.processedPages).toBe(25);
    const count = f.calls.length;
    f.store.close();
    const restarted = new LocalKnowledge(f.root, f.runner);
    await restarted.resume(job.id);
    expect(f.calls).toHaveLength(count);
    expect(restarted.progress(job.id).state).toBe('review_required');
    expect(
      (await restarted.create(f.file, metadata, { batchPages: 2, maxPages: 100 })).id,
    ).toBe(job.id);
    restarted.close();
  });
  it('retries only the failed extraction batch and retains prior completed artifacts', async () => {
    const f = fixture(6),
      job = await f.store.create(f.file, metadata, { batchPages: 2 });
    f.setFail(3);
    await expect(f.store.resume(job.id)).rejects.toThrow('SIMULATED_BATCH_FAILURE');
    expect(f.store.batches(job.id)[0].state).toBe('complete');
    await expect(f.store.resume(job.id)).rejects.toThrow('FAILED_BATCH_REQUIRES_RETRY');
    f.setFail(-1);
    await f.store.resume(job.id, true);
    expect(f.calls.filter((p) => p === 1)).toHaveLength(1);
    expect(f.calls.filter((p) => p === 3)).toHaveLength(2);
    f.store.close();
  });
  it('detects checkpoint corruption, source mutation, and rejects cancellation resumes', async () => {
    const f = fixture(2),
      job = await f.store.create(f.file, metadata);
    await f.store.resume(job.id);
    const artifact = f.store.batches(job.id)[0].extraction!;
    writeFileSync(artifact, 'tampered');
    await expect(f.store.resume(job.id)).rejects.toThrow('ARTIFACT_CHECKSUM_MISMATCH');
    f.store.cancel(job.id);
    await expect(f.store.resume(job.id, true)).rejects.toThrow('CANCELLED');
    f.store.close();
  });
  it('enforces resource budgets, one active runner and privacy attestation', async () => {
    const f = fixture(101);
    await expect(f.store.create(f.file, metadata)).rejects.toThrow('PAGE_COUNT_BUDGET');
    await expect(
      f.store.create(f.file, { ...metadata, containsPatientData: true }),
    ).rejects.toThrow();
    writeFileSync(
      join(f.root, 'runner.lock'),
      JSON.stringify({ pid: process.pid, owner: 'another-operation' }),
    );
    await expect(f.store.create(f.file, metadata)).rejects.toThrow(
      'ONE_ACTIVE_DOCUMENT_ONLY',
    );
    f.store.close();
  });
  it('recovers a dead process lock and stores canonical content by hash', async () => {
    const f = fixture(2);
    writeFileSync(
      join(f.root, 'runner.lock'),
      JSON.stringify({ pid: 2147483647, owner: 'dead' }),
    );
    const job = await f.store.create(f.file, metadata);
    await f.store.resume(job.id);
    const chunks = f.store.chunks(job.id, 0);
    expect(chunks[0].contentHash).toBe(hash(chunks[0].content));
    expect(readFileSync(f.store.job(job.id).manifest!, 'utf8')).not.toContain(
      'Synthetic canonical page',
    );
    f.store.review(job.id, 'Reviewed synthetic fixture and its provenance');
    expect(f.store.db.prepare('SELECT COUNT(*) AS n FROM reviews').get()).toMatchObject({
      n: 1,
    });
    f.store.close();
  });
});
describe('free-tier budget manager', () => {
  it('requires a current account baseline and accounts for shared app usage and reserves', () => {
    const now = new Date('2026-12-22T12:00:00Z'),
      state = freshBudget(now);
    expect(() => reserveBudget(state, { workerRequests: 1 }, now)).toThrow(
      'account_baseline_required',
    );
    state.observedAt = now.toISOString();
    state.baseline = { workerRequests: 29000 };
    expect(() => reserveBudget(state, { workerRequests: 2000 }, now)).toThrow(
      'workerRequests',
    );
    expect(reserveBudget(state, { workerRequests: 100 }, now).usage.workerRequests).toBe(
      100,
    );
    expect(() => reserveBudget(state, { aiNeurons: NaN }, now)).toThrow('INVALID_USAGE');
  });
  it('resets periodic counters with a fresh baseline but never resets stored capacity', () => {
    const old = new Date('2026-12-21T23:59:00Z'),
      now = new Date('2026-12-22T00:01:00Z'),
      state = freshBudget(old);
    state.observedAt = now.toISOString();
    state.usage = { workerRequests: 29000, vectorStoredDimensions: 1_400_000 };
    const next = reserveBudget(state, { workerRequests: 10 }, now);
    expect(next.usage.workerRequests).toBe(10);
    expect(next.usage.vectorStoredDimensions).toBe(1_400_000);
    try {
      reserveBudget(next, { vectorStoredDimensions: 200000 }, now);
      throw new Error('must pause');
    } catch (e) {
      expect(e).toBeInstanceOf(BudgetPause);
      expect((e as BudgetPause).resumeAt).toBeNull();
    }
  });
});
