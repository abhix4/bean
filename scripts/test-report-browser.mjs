// Disposable synthetic D1/R2 + blank Firebase frontend. Never uses production auth/data.
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';
const directory = await mkdtemp(join(tmpdir(), 'bean-report-browser-'));
const children = [];
async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
function launch(command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: process.cwd(),
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', ...env },
  });
  let output = '';
  child.stdout.on('data', (data) => {
    output = (output + data).slice(-12000);
  });
  child.stderr.on('data', (data) => {
    output = (output + data).slice(-12000);
  });
  const finished = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0
        ? resolve(output)
        : reject(Error(`${command} exited ${code}:\n${output}`)),
    );
  });
  // Long-running servers can exit while another child is being awaited.
  finished.catch(() => {});
  children.push(child);
  return { child, finished };
}
async function ready(url, child) {
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null)
      throw Error('Synthetic preview exited before becoming ready.');
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1500) })).ok) return;
    } catch {
      /* starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw Error('Synthetic preview did not become ready in 45 seconds.');
}
try {
  const apiPort = await freePort(),
    webPort = await freePort();
  const config = join(directory, 'wrangler.json');
  await writeFile(
    config,
    JSON.stringify({
      name: 'bean-report-browser',
      main: resolve('apps/api/tests/browser-worker.ts'),
      compatibility_date: '2025-12-01',
      vars: { GOOGLE_GENERATIVE_AI_API_KEY: 'synthetic-mock-only' },
      r2_buckets: [
        { binding: 'REPORTS_BUCKET', bucket_name: 'synthetic-report-browser' },
      ],
      d1_databases: [
        {
          binding: 'DB',
          database_name: 'bean-report-browser',
          database_id: crypto.randomUUID(),
          migrations_dir: resolve('apps/api/migrations'),
        },
      ],
    }),
  );
  const wrangler = ['--filter', '@kidney/api', 'exec', 'wrangler'];
  await launch('pnpm', [
    ...wrangler,
    'd1',
    'migrations',
    'apply',
    'bean-report-browser',
    '--local',
    '--config',
    config,
  ]).finished;
  const api = launch('pnpm', [
    ...wrangler,
    'dev',
    '--config',
    config,
    '--port',
    String(apiPort),
    '--ip',
    '127.0.0.1',
  ]);
  await ready(`http://127.0.0.1:${apiPort}/api/profile`, api.child);
  const web = launch(
    'pnpm',
    [
      '--filter',
      '@kidney/web',
      'exec',
      'vite',
      '--host',
      '127.0.0.1',
      '--port',
      String(webPort),
      '--strictPort',
    ],
    {
      BEAN_API_ORIGIN: `http://127.0.0.1:${apiPort}`,
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
    },
  );
  const origin = `http://127.0.0.1:${webPort}`;
  await ready(origin, web.child);
  const selectedTests = process.argv.slice(2);
  for (const test of selectedTests.length
    ? selectedTests
    : [
        'tests/navigation-browser.mjs',
        'tests/page-loader-browser.mjs',
        'tests/recovery-browser.mjs',
        'tests/browser.mjs',
        'tests/daily-chart-browser.mjs',
        'tests/agent-browser.mjs',
        'tests/reports-browser.mjs',
        'tests/medical-browser.mjs',
        'tests/medication-chat-browser.mjs',
        'tests/medicine-analytics-browser.mjs',
        'tests/document-review-browser.mjs',
        'tests/stitch-ui-browser.mjs',
      ]) {
    const output = await launch('node', [test], { BEAN_WEB_URL: origin }).finished;
    console.log(output.trim());
  }
} finally {
  for (const child of children)
    if (child.exitCode === null && child.signalCode === null) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {
        /* already stopped */
      }
    }
  await Promise.all(
    children
      .filter((c) => c.exitCode === null && c.signalCode === null)
      .map((c) => new Promise((resolve) => c.once('exit', resolve))),
  );
  await rm(directory, { recursive: true, force: true });
}
