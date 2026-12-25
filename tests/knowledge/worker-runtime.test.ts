import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { it, expect } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fixturePdf, metadata } from './studio-fixture';

it('registers a PDF through the actual Worker runtime, not Node Hono dispatch', async () => {
  const require = createRequire(
    realpathSync('apps/api/node_modules/wrangler/package.json'),
  );
  const { build } = require('esbuild') as {
    build: (
      options: Record<string, unknown>,
    ) => Promise<{ outputFiles: { text: string }[] }>;
  };
  const bundled = await build({
    stdin: {
      contents: `
        import app from './apps/api/src/index';
        export default app;
      `,
      resolveDir: resolve('.'),
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    target: 'es2022',
    conditions: ['workerd', 'worker', 'browser'],
  });
  let redirect = false;
  const parser = createServer(async (req, res) => {
    if (req.url !== '/extract' || req.headers.authorization !== 'Bearer synthetic-only') {
      res.writeHead(403).end();
      return;
    }
    if (redirect) {
      res.writeHead(302, { Location: '/unexpected' }).end();
      return;
    }
    const hash = createHash('sha256');
    for await (const chunk of req) hash.update(chunk);
    res.writeHead(202, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ jobId: hash.digest('hex'), state: 'queued' }));
  });
  await new Promise<void>((resolve) => parser.listen(0, '127.0.0.1', resolve));
  const parserPort = (parser.address() as { port: number }).port;
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: bundled.outputFiles[0].text,
      compatibilityDate: '2025-12-01',
      d1Databases: ['DB', 'KNOWLEDGE_DB'],
      r2Buckets: ['KNOWLEDGE_BUCKET'],
      bindings: {
        KNOWLEDGE_LOCAL_MODE: 'true',
        KNOWLEDGE_ADMIN_UIDS: 'demo',
        DEMO_MODE: 'true',
        KNOWLEDGE_PARSER_URL: `http://127.0.0.1:${parserPort}`,
        KNOWLEDGE_PARSER_TOKEN: 'synthetic-only',
      },
    }),
  );
  try {
    const patientDb = await mf.getD1Database('DB');
    for (const file of readdirSync('apps/api/migrations')
      .filter((f) => f.endsWith('.sql'))
      .sort())
      for (const sql of readFileSync('apps/api/migrations/' + file, 'utf8').split(
        '--> statement-breakpoint',
      ))
        if (sql.trim()) await patientDb.prepare(sql).run();
    const db = await mf.getD1Database('KNOWLEDGE_DB');
    for (const file of readdirSync('apps/api/knowledge-migrations')
      .filter((f) => f.endsWith('.sql'))
      .sort())
      for (const sql of readFileSync(
        'apps/api/knowledge-migrations/' + file,
        'utf8',
      ).split('--> statement-breakpoint'))
        if (sql.trim()) await db.prepare(sql).run();
    const form = new FormData();
    form.set(
      'file',
      new Blob([fixturePdf(), new Uint8Array(3 * 1024 * 1024)], {
        type: 'application/pdf',
      }),
      'synthetic.pdf',
    );
    form.set('metadata', JSON.stringify(metadata));
    const multipart = new Response(form);
    const response = await mf.dispatchFetch(
      'http://127.0.0.1/api/admin/knowledge/documents',
      {
        method: 'POST',
        headers: { 'Content-Type': multipart.headers.get('Content-Type')! },
        body: await multipart.arrayBuffer(),
      },
    );
    const body = await response.json();
    expect(body).not.toHaveProperty('error');
    expect(response.status).toBe(201);
    expect(body).toMatchObject({ version: { state: 'uploaded' } });
    const { version } = body as { version: { id: string } };
    const processUrl = `http://127.0.0.1/api/admin/knowledge/documents/${version.id}/process`;
    const started = await mf.dispatchFetch(processUrl, { method: 'POST' });
    expect(await started.json()).toMatchObject({ state: 'queued' });
    expect(started.status).toBe(200);
    redirect = true;
    const redirected = await mf.dispatchFetch(processUrl, { method: 'POST' });
    expect(await redirected.json()).toMatchObject({
      error: { code: 'LOCAL_PARSER_FAILED' },
    });

    const invalid = new FormData();
    invalid.set(
      'file',
      new Blob([fixturePdf()], { type: 'application/pdf' }),
      'invalid-metadata.pdf',
    );
    invalid.set('metadata', JSON.stringify({ ...metadata, sourceUrl: 'https://' }));
    const encoded = new Response(invalid);
    const invalidResponse = await mf.dispatchFetch(
      'http://127.0.0.1/api/admin/knowledge/documents',
      {
        method: 'POST',
        headers: { 'Content-Type': encoded.headers.get('Content-Type')! },
        body: await encoded.arrayBuffer(),
      },
    );
    expect(invalidResponse.status).toBe(400);
    expect(await invalidResponse.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    });
  } finally {
    await mf.dispose();
    await new Promise<void>((resolve) => parser.close(() => resolve()));
  }
}, 30000);
