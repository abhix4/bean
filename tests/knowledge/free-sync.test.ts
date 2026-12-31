import { migrateKnowledge } from './migrations';
import { afterEach, describe, expect, it } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { Hono } from '../../apps/api/node_modules/hono';
import { freeSync } from '../../apps/api/src/services/knowledge/free-sync';
import { knowledgeService } from '../../apps/api/src/services/knowledge/service';
import { createKnowledgeRoutes } from '../../apps/api/src/routes/knowledge';
import { handleError } from '../../apps/api/src/utils/http';
import { chunkDocument } from '../../packages/knowledge/src/chunking';
import { sha256 } from '../../packages/knowledge/src/hash';
import { cloudModelIdentity } from '../../packages/knowledge/src/embeddings';
import type {
  VectorStore,
  KnowledgeEnvironment,
} from '../../apps/api/src/services/knowledge/adapters';
let mf: Miniflare | undefined;
afterEach(async () => {
  await mf?.dispose();
  mf = undefined;
});
const metadata = {
  title: 'Synthetic sync state fixture',
  publisher: 'Test publisher',
  sourceType: 'patient_education' as const,
  sourceUrl: 'https://example.org/sync',
  license: 'Synthetic test fixture',
  licenseUrl: 'https://example.org/license',
  rightsConfirmed: true as const,
  containsPatientData: false as const,
  version: 'one',
  topics: [],
};
async function setup() {
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: 'export default {fetch(){return new Response("test")}}',
      d1Databases: ['KB', 'PATIENT_DB'],
      r2Buckets: ['KB_BUCKET', 'PATIENT_BUCKET'],
    }),
  );
  const db = (await mf.getD1Database('KB')) as unknown as D1Database,
    bucket = (await mf.getR2Bucket('KB_BUCKET')) as unknown as R2Bucket;
  await migrateKnowledge(db);
  let embedCalls = 0,
    mutations = 0,
    failIndex = false,
    visible = true,
    failEmbed = false;
  const rows = new Map<string, number[]>();
  const embeddings = {
    identity: cloudModelIdentity,
    dimensions: 768,
    async embed(texts: string[]) {
      embedCalls++;
      if (failEmbed) throw new Error('simulated ambiguous inference failure');
      return texts.map(() => Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0)));
    },
  };
  const vectors: VectorStore = {
    async upsert(v) {
      mutations++;
      if (failIndex) throw new Error('index rejected');
      for (const item of v) rows.set(item.id, item.values);
    },
    async present(ids) {
      return visible ? ids.filter((id) => rows.has(id)) : [];
    },
    async query() {
      return [...rows.keys()].map((id) => ({ id, score: 1 }));
    },
    async remove(ids) {
      for (const id of ids) rows.delete(id);
    },
  };
  const deps = { db, bucket, embeddings, vectors },
    service = freeSync(deps);
  await service.baseline({ baseline: {}, observedAt: new Date().toISOString() });
  const source = new TextEncoder().encode(
      '%PDF-synthetic source only, real parser not used in this unit test',
    ),
    sourceHash = await sha256(source);
  const sourceId = await sha256(metadata.sourceUrl),
    docId = await sha256(`${sourceId}:${metadata.title}`),
    versionId = await sha256(`${docId}:${metadata.version}:${sourceHash}`);
  const chunks = await chunkDocument(
    {
      schemaVersion: 1,
      sourceSha256: sourceHash,
      parser: 'synthetic',
      pageCount: 1,
      warnings: [],
      blocks: [
        {
          id: 'b1',
          kind: 'text',
          text: 'Synthetic source passage with units 2.5 mg/dL and its qualifying exception.',
          headingPath: ['Synthetic'],
          pageStart: 1,
          pageEnd: 1,
        },
      ],
    },
    versionId,
  );
  const input = {
    metadata,
    sourceSha256: sourceHash,
    manifestHash: 'a'.repeat(64),
    expectedChunks: chunks.length,
    expectedChildren: 1,
    expectedParts: 1,
    expectedArtifacts: 1,
    sourceBytes: source.length,
  };
  return {
    deps,
    service,
    input,
    chunks,
    source,
    rows,
    getCalls: () => ({ embedCalls, mutations }),
    setFailIndex: (v: boolean) => {
      failIndex = v;
    },
    setVisible: (v: boolean) => {
      visible = v;
    },
    setFailEmbed: (v: boolean) => {
      failEmbed = v;
    },
  };
}
describe('free-tier cloud synchronization with local D1/R2 and mocked inference/index', () => {
  it.each([false, true])(
    'synchronizes idempotently, verifies visibility and never publishes automatically (existing PDF %s)',
    async (existingPdf) => {
      const f = await setup();
      if (existingPdf)
        await knowledgeService(f.deps).register(
          new File([f.source], 'fixture.pdf'),
          metadata,
          'admin',
        );
      const start = await f.service.start(f.input, 'admin'),
        id = start.sessionId;
      expect((await f.service.start(f.input, 'admin')).sessionId).toBe(id);
      await expect(f.service.finish(id)).rejects.toMatchObject({
        code: 'SYNC_INCOMPLETE',
      });
      await expect(
        f.service.start({ ...f.input, expectedParts: 2 }, 'admin'),
      ).rejects.toMatchObject({ code: 'SYNC_PLAN_CHANGED' });
      const otherSource = new TextEncoder().encode('%PDF-other');
      await expect(
        f.service.upload(
          id,
          'source',
          0,
          otherSource,
          await sha256(otherSource),
          'source',
        ),
      ).rejects.toMatchObject({ code: 'PART_CHECKSUM_MISMATCH' });
      await f.service.upload(
        id,
        'source',
        0,
        f.source,
        f.input.sourceSha256,
        'source-part-0',
      );
      const artifact = new TextEncoder().encode('{"synthetic":true}');
      await f.service.upload(
        id,
        'artifact',
        0,
        artifact,
        await sha256(artifact),
        'artifact-part-0',
      );
      await f.service.chunks(id, 0, { chunks: f.chunks });
      await f.service.chunks(id, 0, { chunks: f.chunks });
      await expect(
        f.service.chunks(id, 1, { chunks: [{ ...f.chunks[0], pageEnd: 2 }] }),
      ).rejects.toMatchObject({ code: 'BATCH_CONFLICT' });
      f.setVisible(false);
      expect((await f.service.index(id, 0)).state).toBe('indexing');
      expect((await f.service.index(id, 0)).state).toBe('indexing');
      expect(f.getCalls()).toEqual({ embedCalls: 1, mutations: 1 });
      f.setVisible(true);
      expect((await f.service.index(id, 0)).state).toBe('verified');
      expect((await f.service.index(id, 0)).duplicate).toBe(true);
      expect((await f.service.finish(id)).reviewRequired).toBe(true);
      expect((await f.service.finish(id)).state).toBe('complete');
      const version = await knowledgeService(f.deps).version(start.versionId);
      const stored = await f.deps.bucket.get(version.original_key);
      if (existingPdf)
        expect(await stored?.text()).toBe(new TextDecoder().decode(f.source));
      else
        expect(await stored?.json()).toMatchObject({
          sourceSha256: f.input.sourceSha256,
          partCount: 1,
          bytes: f.source.length,
        });
      await expect(f.service.cancel(id)).rejects.toMatchObject({
        code: 'ALREADY_COMPLETE',
      });
      expect(await knowledgeService(f.deps).search('test', 2)).toEqual([]);
      await knowledgeService(f.deps).publish(
        start.versionId,
        'admin',
        'Synthetic fixture and provenance reviewed',
      );
      expect(await knowledgeService(f.deps).search('test', 2)).toHaveLength(1);
      expect(
        (
          await mf!
            .getD1Database('PATIENT_DB')
            .then((db) =>
              db
                .prepare(
                  "SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE 'knowledge_%'",
                )
                .first(),
            )
        ).n,
      ).toBe(0);
      expect(
        (await mf!.getR2Bucket('PATIENT_BUCKET').then((b) => b.list())).objects,
      ).toHaveLength(0);
    },
    30000,
  );
  it('recovers failed indexing from persisted embedding artifacts without repeated inference', async () => {
    const f = await setup(),
      { sessionId: id } = await f.service.start(f.input, 'admin');
    await f.service.chunks(id, 0, { chunks: f.chunks });
    f.setFailIndex(true);
    await expect(f.service.index(id, 0)).rejects.toThrow();
    f.setFailIndex(false);
    expect(await f.service.index(id, 0)).toMatchObject({
      state: 'indexing',
      uncertain: true,
    });
    expect(f.getCalls()).toEqual({ embedCalls: 1, mutations: 1 });
    await f.service.index(id, 0, true);
    expect(f.getCalls()).toEqual({ embedCalls: 1, mutations: 2 });
  }, 30000);
  it('does not automatically repeat ambiguous inference and fences cancelled attempts', async () => {
    const f = await setup(),
      { sessionId: id, versionId } = await f.service.start(f.input, 'admin');
    await f.service.chunks(id, 0, { chunks: f.chunks });
    f.setFailEmbed(true);
    await expect(f.service.index(id, 0)).rejects.toMatchObject({
      code: 'UNCERTAIN_EMBEDDING',
    });
    await expect(f.service.index(id, 0)).rejects.toMatchObject({
      code: 'UNCERTAIN_EMBEDDING',
    });
    expect(f.getCalls().embedCalls).toBe(1);
    await f.service.cancel(id);
    await expect(f.service.index(id, 0, true)).rejects.toMatchObject({
      code: 'SYNC_CANCELLED_OR_COMPLETE',
    });
    await expect(
      knowledgeService(f.deps).publish(
        versionId,
        'admin',
        'Must never publish cancellation',
      ),
    ).rejects.toMatchObject({ code: 'REVIEW_NOT_READY' });
  }, 30000);
  it('pauses for quota/capacity, detects part corruption and denies ordinary users', async () => {
    const f = await setup();
    await expect(
      f.service.start(
        { ...f.input, expectedChildren: 10000, expectedChunks: 10001 },
        'admin',
      ),
    ).rejects.toMatchObject({ code: 'FREE_TIER_CAPACITY' });
    const { sessionId: id } = await f.service.start(f.input, 'admin');
    await expect(
      f.service.upload(id, 'source', 0, f.source, '0'.repeat(64), 'source'),
    ).rejects.toMatchObject({ code: 'PART_CHECKSUM_MISMATCH' });
    const app = new Hono<{
      Bindings: KnowledgeEnvironment;
      Variables: { userId: string };
    }>();
    app.use('*', async (c, next) => {
      c.set('userId', 'ordinary');
      await next();
    });
    app.onError(handleError);
    app.route('/api', createKnowledgeRoutes());
    for (const path of ['/sync', '/cloud-budget'])
      expect(
        (
          await app.request(
            `http://localhost/api/admin/knowledge${path}`,
            { method: 'POST', body: '{}' },
            { KNOWLEDGE_ADMIN_UIDS: 'admin' },
          )
        ).status,
      ).toBe(403);
    const ownRequests = (await f.service.budget()).state.usage.workerRequests || 0;
    await f.service.baseline({
      baseline: { workerRequests: 30000 - ownRequests },
      observedAt: new Date().toISOString(),
    });
    await expect(f.service.progress(id)).rejects.toMatchObject({
      code: 'FREE_TIER_PAUSED',
    });
  }, 30000);
});
