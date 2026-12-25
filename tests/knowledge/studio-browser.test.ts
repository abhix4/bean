import { choosePicker } from '../search-picker-browser.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
/** Opt-in Playwright against real disposable D1/R2 APIs and a synthetic local parser. */
import { it, expect } from 'vitest';
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import {
  studioFixture,
  metadata,
  quote,
  fixturePdf,
  medicalProofDirectory,
} from './studio-fixture';
it.runIf(process.env.BEAN_STUDIO_BROWSER === '1')(
  'completes studio admin workflows in a desktop browser',
  async () => {
    const f = await studioFixture();
    const api = createServer(async (req, res) => {
      try {
        const chunks: Buffer[] = [];
        for await (const part of req) chunks.push(part);
        const method = req.method || 'GET';
        const response = await f.app.request(
          'http://127.0.0.1:8788' + req.url,
          {
            method,
            headers: req.headers as Record<string, string>,
            ...(!['GET', 'HEAD'].includes(method) ? { body: Buffer.concat(chunks) } : {}),
          },
          f.env,
        );
        res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
        res.end(Buffer.from(await response.arrayBuffer()));
      } catch {
        res.writeHead(500);
        res.end('fixture server failed');
      }
    });
    await new Promise<void>((resolve) => api.listen(0, '127.0.0.1', resolve));
    const apiPort = (api.address() as { port: number }).port;
    // Vite port 0 allocates an isolated free port; get its origin from output.
    const web = spawn(
      'pnpm',
      ['--filter', '@kidney/web', 'exec', 'vite', '--host', '127.0.0.1', '--port', '0'],
      {
        env: {
          ...process.env,
          BEAN_API_ORIGIN: 'http://127.0.0.1:' + apiPort,
          VITE_FIREBASE_API_KEY: '',
          VITE_FIREBASE_AUTH_DOMAIN: '',
          VITE_FIREBASE_PROJECT_ID: '',
          NO_COLOR: '1',
        },
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    let output = '';
    web.stdout.on('data', (data) => {
      output += data.toString();
    });
    web.stderr.on('data', (data) => {
      output += data.toString();
    });
    let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
    try {
      const deadline = Date.now() + 30000;
      while (!/http:\/\/127\.0\.0\.1:\d+/.test(output) && Date.now() < deadline)
        await new Promise((r) => setTimeout(r, 100));
      const origin = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (!origin) throw new Error('Vite did not start: ' + output);
      f.env.KNOWLEDGE_STUDIO_ORIGINS = origin;
      browser = await chromium.launch({
        headless: true,
        executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
      });
      const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
      page.setDefaultTimeout(15000);
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(origin + '/knowledge');
      await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
      await page.getByRole('heading', { name: 'Collection activity' }).waitFor();
      await page.getByRole('button', { name: 'Documents', exact: true }).click();
      await page.getByLabel('Title', { exact: true }).fill(metadata.title);
      await page.getByLabel('Publisher', { exact: true }).fill(metadata.publisher);
      await choosePicker(
        page.getByRole('button', { name: 'Source type', exact: true }),
        metadata.sourceType,
      );
      await page.getByLabel('Source URL', { exact: true }).fill(metadata.sourceUrl);
      await page.getByLabel('Version', { exact: true }).fill(metadata.version);
      await page.getByLabel('License', { exact: true }).fill(metadata.license);
      await page.getByLabel('License URL', { exact: true }).fill(metadata.licenseUrl);
      await page.getByLabel('Original PDF', { exact: true }).setInputFiles({
        name: 'synthetic.pdf',
        mimeType: 'application/pdf',
        buffer: fixturePdf(),
      });
      await page.getByRole('checkbox', { name: /I have authorization/ }).check();
      await page.getByRole('button', { name: 'Register draft', exact: true }).click();
      await page.getByRole('button', { name: metadata.title }).waitFor();
      await page.getByRole('button', { name: metadata.title }).click();
      await page.getByRole('heading', { name: 'Metadata and version history' }).waitFor();
      const authors = medicalProofDirectory
        ? (metadata as { authors?: string[] }).authors || []
        : ['A. Synthetic Author'];
      await page.getByLabel('Authors (one per line)').last().fill(authors.join('\n'));
      const savedMetadata = page.waitForResponse(
        (r) => r.url().endsWith('/metadata') && r.request().method() === 'PATCH',
      );
      await page.getByRole('button', { name: 'Save metadata', exact: true }).click();
      expect((await savedMetadata).status()).toBe(200);
      await page.getByRole('button', { name: 'Ingestion', exact: true }).click();
      await page.getByText('Local CLI handoff', { exact: true }).waitFor();
      expect(
        await page
          .getByRole('button', { name: 'Start local ingestion', exact: true })
          .count(),
      ).toBe(0);
      await page.getByRole('button', { name: 'Documents', exact: true }).click();
      const finish = page.waitForResponse(
        (r) => r.url().endsWith('/process/finish') && r.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Process locally', exact: true }).click();
      expect((await finish).status()).toBe(200);
      await page.getByText('Ready for review.', { exact: false }).waitFor();
      const row = (await f.db
        .prepare('SELECT id FROM knowledge_document_versions LIMIT 1')
        .first<{ id: string }>())!;
      const id = row.id;
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await page.getByRole('button', { name: 'Chunks', exact: true }).click();
      await page
        .getByRole('heading', { name: 'Automated diagnostics', exact: true })
        .waitFor();
      if (!medicalProofDirectory) await page.getByText(quote, { exact: true }).waitFor();
      await page.locator('canvas[data-rendered="true"]').waitFor();
      await page.screenshot({
        path: '/tmp/bean-studio-minimal-inspector.png',
        fullPage: true,
      });

      await page.getByRole('button', { name: 'Documents', exact: true }).click();
      await page.getByRole('button', { name: 'Refresh', exact: true }).click();
      await page.getByRole('button', { name: metadata.title }).click();
      await page
        .getByLabel('Review notes', { exact: true })
        .fill('Compared source and extracted passages for synthetic test.');
      expect(
        await page.getByRole('button', { name: 'Publish reviewed version' }).isDisabled(),
      ).toBe(true);
      await page
        .getByRole('checkbox', { name: /I reviewed the original source/ })
        .check();
      await page.getByRole('button', { name: 'Publish reviewed version' }).click();
      await page.getByRole('button', { name: /· published/ }).waitFor();
      await page.getByRole('button', { name: 'Retrieval', exact: true }).click();
      await page
        .getByLabel('Medical question', { exact: true })
        .fill(
          medicalProofDirectory
            ? 'What is chronic kidney disease?'
            : 'What filters blood?',
        );
      await choosePicker(
        page.getByRole('button', { name: 'Mode', exact: true }),
        'compare',
      );
      await page.getByRole('button', { name: 'Run retrieval', exact: true }).click();
      await page.getByRole('link', { name: 'Source citation' }).first().waitFor();
      if (medicalProofDirectory) {
        const response = await f.call('search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: 'What is chronic kidney disease?',
            limit: 3,
            options: { mode: 'vector' },
            debug: true,
          }),
        });
        expect(response.status).toBe(200);
        const result = (await response.json()) as {
          data: {
            content: string;
            source: { pageStart: number; documentVersionId: string };
          }[];
          claimSupportValidated: boolean;
        };
        expect(
          result.data.some((r) =>
            /pathophysiologic conditions|persistent reduction/i.test(r.content),
          ),
        ).toBe(true);
        expect(
          result.data.every(
            (r) => r.source.pageStart === 1 && r.source.documentVersionId === id,
          ),
        ).toBe(true);
        expect(result.claimSupportValidated).toBe(false);
        writeFileSync(
          join(medicalProofDirectory, 'studio-proof.json'),
          JSON.stringify(
            {
              source: metadata.title,
              sourceVersion: id,
              question: 'What is chronic kidney disease?',
              retrievalMode: 'vector',
              matchingPassages: result.data.length,
              citations: result.data.map((r) => r.source),
              clinicalValidation: false,
              publication: 'developer-reviewed only in disposable local D1/R2',
            },
            null,
            2,
          ),
        );
      }

      await page.screenshot({ path: '/tmp/bean-studio-retrieval.png', fullPage: true });
      await page.getByRole('button', { name: 'Evaluation', exact: true }).click();
      await page.getByRole('heading', { name: 'Local evaluation CLI' }).waitFor();
      expect(
        await page
          .getByRole('button', { name: 'Run local evaluation', exact: true })
          .count(),
      ).toBe(0);
      await page.getByRole('button', { name: 'Documents', exact: true }).click();
      await page.getByRole('button', { name: 'Retire version', exact: true }).click();
      await page.getByRole('button', { name: /· retired/ }).waitFor();
      await page
        .getByRole('button', { name: 'Archive retired version', exact: true })
        .click();
      await page.getByRole('button', { name: /· archived/ }).waitFor();
      await page.setExtraHTTPHeaders({ 'X-Test-User': 'ordinary' });
      await page.reload();
      await page.getByRole('button', { name: 'Explore the synthetic demo' }).click();
      await page
        .getByRole('alert')
        .filter({ hasText: /administrator access/ })
        .waitFor();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      expect(errors).toEqual([]);
      const audit = await f.db
        .prepare('SELECT action FROM knowledge_admin_audit WHERE resource=?')
        .bind(id)
        .all<{ action: string }>();
      expect(audit.results.map((r) => r.action)).toEqual(
        expect.arrayContaining([
          'metadata',
          'document:publish',
          'document:retire',
          'lifecycle:archived',
        ]),
      );
      if (medicalProofDirectory)
        console.log(
          'Authorized medical excerpt: locally ingested, inspected, reviewed, published, retrieved with real BGE, then retired and archived in disposable D1/R2.',
        );

      await page.close();
    } finally {
      await browser?.close();
      if (web.pid) {
        try {
          process.kill(-web.pid, 'SIGTERM');
        } catch {
          /* already exited */
        }
      }
      api.closeAllConnections();
      await new Promise<void>((resolve) => api.close(() => resolve()));
      await f.dispose();
    }
  },
  120000,
);
