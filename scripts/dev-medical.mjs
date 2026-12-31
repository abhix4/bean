import { parseEnv } from 'node:util';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const varsPath = resolve(root, 'apps/api/.dev.vars');
const python = resolve(root, 'services/document-parser/.venv/bin/python');
if (!existsSync(varsPath) || !existsSync(python)) {
  console.error(
    'Medical development requires apps/api/.dev.vars and the existing services/document-parser/.venv. See docs/knowledge/phase-2-local.md for setup. No dependencies are downloaded automatically.',
  );
  process.exit(1);
}
const vars = parseEnv(readFileSync(varsPath, 'utf8'));
let token = vars.KNOWLEDGE_PARSER_TOKEN;
if (!token) {
  token = randomBytes(24).toString('hex');
  appendFileSync(varsPath, `\nKNOWLEDGE_PARSER_TOKEN=${token}\n`);
  console.log(
    'Configured a local parser credential in apps/api/.dev.vars (value hidden).',
  );
}
if (token.length < 24) {
  console.error(
    'KNOWLEDGE_PARSER_TOKEN must have at least 24 characters. Use the same credential for the API and parser.',
  );
  process.exit(1);
}
const parserUrl = new URL(vars.KNOWLEDGE_PARSER_URL || 'http://127.0.0.1:8791');
if (
  parserUrl.protocol !== 'http:' ||
  !['127.0.0.1', 'localhost'].includes(parserUrl.hostname) ||
  parserUrl.username ||
  parserUrl.password
) {
  console.error('KNOWLEDGE_PARSER_URL must be an HTTP loopback URL.');
  process.exit(1);
}
const children = new Set();
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  }
  const timeout = setTimeout(() => {
    for (const child of children) {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {
        child.kill('SIGKILL');
      }
    }
  }, 5000);
  timeout.unref();
  process.exitCode = code;
}
function launch(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    detached: true,
    ...options,
  });
  children.add(child);
  child.once('error', () => {
    console.error(`Unable to start ${command}.`);
    stop(1);
  });
  child.once('exit', (code) => {
    children.delete(child);
    stop(code ?? 1);
  });
  return child;
}
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
launch(
  python,
  [
    '-m',
    'uvicorn',
    'app.main:app',
    '--no-access-log',
    '--host',
    parserUrl.hostname,
    '--port',
    parserUrl.port || '80',
  ],
  {
    cwd: resolve(root, 'services/document-parser'),
    env: {
      ...process.env,
      PARSER_TOKEN: token,
      LOCAL_EMBEDDINGS: 'true',
      PARSER_OFFLINE: 'true',
      HF_HOME: resolve(root, '.bean-knowledge/model-cache'),
      HF_HUB_OFFLINE: '1',
      TRANSFORMERS_OFFLINE: '1',
      OMP_NUM_THREADS: '2',
      TOKENIZERS_PARALLELISM: 'false',
    },
  },
);
launch('pnpm', [
  '--parallel',
  '--filter',
  '@kidney/api',
  '--filter',
  '@kidney/web',
  'run',
  'dev:medical',
]);
