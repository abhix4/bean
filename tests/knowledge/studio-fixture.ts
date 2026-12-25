import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Hono } from '../../apps/api/node_modules/hono';
import { createKnowledgeRoutes } from '../../apps/api/src/routes/knowledge';
import { handleError } from '../../apps/api/src/utils/http';
import { knowledgeService } from '../../apps/api/src/services/knowledge/service';
import { LocalBge } from '../../scripts/knowledge/bge';
import { knowledgeAdapters } from '../../apps/api/src/services/knowledge/adapters';
import type { KnowledgeEnvironment } from '../../apps/api/src/services/knowledge/adapters';
const syntheticMetadata = {
  title: 'Synthetic kidney reference',
  publisher: 'Bean test fixtures',
  sourceType: 'guideline' as const,
  sourceUrl: 'https://example.org/bean-studio',
  license: 'CC0 synthetic fixture',
  licenseUrl: 'https://example.org/license',
  rightsConfirmed: true as const,
  containsPatientData: false as const,
  version: '1',
  topics: ['renal-physiology'],
};
export const medicalProofDirectory = process.env.BEAN_STUDIO_MEDICAL_DIR;
export const metadata: typeof syntheticMetadata = medicalProofDirectory
  ? JSON.parse(readFileSync(join(medicalProofDirectory, 'metadata.json'), 'utf8'))
  : syntheticMetadata;
export const quote =
  'The synthetic kidney filters blood, except when this synthetic qualifier applies.';
export function fixturePdf() {
  if (medicalProofDirectory)
    return readFileSync(join(medicalProofDirectory, 'source.pdf'));
  const text =
    'BT /F1 14 Tf 40 740 Td (Synthetic kidney reference - engineering fixture only) Tj 0 -30 Td (The synthetic kidney filters blood, except when this synthetic qualifier applies.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + text.length + ' >>\nstream\n' + text + '\nendstream',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += i + 1 + ' 0 obj\n' + object + '\nendobj\n';
  });
  const xref = Buffer.byteLength(pdf);
  pdf +=
    'xref\n0 6\n0000000000 65535 f \n' +
    offsets
      .slice(1)
      .map((o) => String(o).padStart(10, '0') + ' 00000 n \n')
      .join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
    xref +
    '\n%%EOF';
  return Buffer.from(pdf);
}
export async function studioFixture() {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: 'export default {fetch(){return new Response("fixture")}}',
      d1Databases: ['KB'],
      r2Buckets: ['BUCKET'],
    }),
  );
  const db = (await mf.getD1Database('KB')) as unknown as D1Database,
    bucket = (await mf.getR2Bucket('BUCKET')) as unknown as R2Bucket;
  for (const file of readdirSync('apps/api/knowledge-migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort())
    for (const sql of readFileSync('apps/api/knowledge-migrations/' + file, 'utf8').split(
      '--> statement-breakpoint',
    ))
      if (sql.trim()) await db.prepare(sql).run();
  const model = medicalProofDirectory
    ? new LocalBge('services/document-parser/.venv/bin/python')
    : undefined;
  let pendingEmbedding = Promise.resolve();
  const encode = (texts: string[]) => {
    const next = pendingEmbedding.then(() => model!.embed(texts));
    pendingEmbedding = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };
  const parserControl = { corruptArtifact: false, busy: false, longParagraph: false };
  const extracted = new Map<string, unknown>();
  const parser = createServer(async (req, res) => {
    if (
      req.headers.authorization === 'Bearer synthetic-only' &&
      req.url === '/extract' &&
      req.method === 'POST'
    ) {
      if (parserControl.busy) {
        res.writeHead(429);
        res.end();
        return;
      }
      const bytes: Buffer[] = [];
      for await (const part of req) bytes.push(part);
      const checksum = createHash('sha256').update(Buffer.concat(bytes)).digest('hex');
      extracted.set(
        checksum,
        medicalProofDirectory
          ? JSON.parse(readFileSync(join(medicalProofDirectory, 'document.json'), 'utf8'))
          : {
              schemaVersion: 1,
              sourceSha256: checksum,
              parser: 'synthetic-fixture',
              pageCount: 1,
              blocks: [
                {
                  id: 'p1',
                  kind: 'text',
                  text: parserControl.longParagraph
                    ? `${quote} ${'Synthetic source context. '.repeat(150)}`
                    : quote,
                  headingPath: ['Synthetic'],
                  pageStart: 1,
                  pageEnd: 1,
                },
              ],
              warnings: [],
            },
      );
      res.writeHead(202, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ jobId: checksum, state: 'complete' }));
      return;
    }
    const job = req.url?.match(/^\/jobs\/([a-f0-9]{64})(\/artifact)?$/);
    if (
      job &&
      req.headers.authorization === 'Bearer synthetic-only' &&
      extracted.has(job[1])
    ) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      const artifact = extracted.get(job[1]) as Record<string, unknown>;
      res.end(
        JSON.stringify(
          job[2]
            ? {
                ...artifact,
                ...(parserControl.corruptArtifact
                  ? { sourceSha256: '0'.repeat(64) }
                  : {}),
              }
            : { jobId: job[1], state: 'complete' },
        ),
      );
      return;
    }
    if (req.url !== '/embed' || req.headers.authorization !== 'Bearer synthetic-only') {
      res.writeHead(403);
      res.end();
      return;
    }
    const bytes: Buffer[] = [];
    for await (const part of req) bytes.push(part);
    const input = JSON.parse(Buffer.concat(bytes).toString()) as { texts: string[] };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        data: model
          ? await encode(input.texts)
          : input.texts.map(() =>
              Array.from({ length: 768 }, (_, i) => (i === 0 ? 1 : 0)),
            ),
      }),
    );
  });
  await new Promise<void>((resolve) => parser.listen(0, '127.0.0.1', resolve));
  const env: KnowledgeEnvironment = {
    KNOWLEDGE_DB: db,
    KNOWLEDGE_BUCKET: bucket,
    KNOWLEDGE_LOCAL_MODE: 'true',
    KNOWLEDGE_ADMIN_UIDS: 'admin',
    KNOWLEDGE_PARSER_TOKEN: 'synthetic-only',
    KNOWLEDGE_PARSER_URL:
      'http://127.0.0.1:' + (parser.address() as { port: number }).port,
  };
  const service = knowledgeService(knowledgeAdapters(env));
  const app = new Hono<{
    Bindings: KnowledgeEnvironment;
    Variables: { userId: string };
  }>();
  app.use('*', async (c, next) => {
    c.set('userId', c.req.header('X-Test-User') || 'admin');
    await next();
  });
  app.route('/api', createKnowledgeRoutes());
  app.onError(handleError);
  const call = (path: string, init?: RequestInit) =>
    app.request('http://127.0.0.1:8788/api/admin/knowledge/' + path, init, env);
  async function seed() {
    const file = new File([fixturePdf()], 'source.pdf', {
      type: 'application/pdf',
    });
    const reg = await service.register(file, metadata, 'admin');
    const extraction = medicalProofDirectory
      ? JSON.parse(readFileSync(join(medicalProofDirectory, 'document.json'), 'utf8'))
      : {
          schemaVersion: 1,
          sourceSha256: reg.version.checksum,
          parser: 'synthetic-fixture',
          pageCount: 1,
          blocks: [
            {
              id: 'p1',
              kind: 'text',
              text: quote,
              headingPath: ['Synthetic'],
              pageStart: 1,
              pageEnd: 1,
            },
          ],
          warnings: [],
        };
    await service.ingest(reg.version.id, extraction);
    await service.verify(reg.version.id);
    return reg.version.id;
  }
  return {
    mf,
    db,
    bucket,
    service,
    parserControl,
    env,
    app,
    call,
    seed,
    dispose: async () => {
      parser.closeAllConnections();
      await new Promise<void>((resolve) => parser.close(() => resolve()));
      model?.close();
      await mf.dispose();
    },
  };
}
