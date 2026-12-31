import { knowledgeEndpoint } from './endpoint.ts';
// Node 22.13+: node --experimental-strip-types scripts/ingest-document.ts ...
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { join } from 'node:path';

const { values } = parseArgs({
  options: {
    file: { type: 'string' },
    metadata: { type: 'string' },
    api: { type: 'string', default: 'http://127.0.0.1:8788' },
    parser: { type: 'string', default: 'http://127.0.0.1:8791' },
    output: { type: 'string', default: '/tmp/bean-knowledge-ingestion' },
  },
});
if (!values.file || !values.metadata || !process.env.PARSER_TOKEN)
  throw new Error(
    'Use --file PDF --metadata metadata.json; set PARSER_TOKEN and optionally BEAN_AUTH_TOKEN.',
  );
const api = knowledgeEndpoint(values.api!),
  parser = knowledgeEndpoint(values.parser!);
const auth: Record<string, string> = process.env.BEAN_AUTH_TOKEN
  ? { Authorization: `Bearer ${process.env.BEAN_AUTH_TOKEN}` }
  : {};
const parserAuth = { Authorization: `Bearer ${process.env.PARSER_TOKEN}` };
async function request(url: URL, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    redirect: 'error',
    signal: AbortSignal.timeout(180000),
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}
const bytes = await readFile(values.file);
const metadata = JSON.parse(await readFile(values.metadata, 'utf8'));
const form = new FormData();
form.set('file', new Blob([bytes], { type: 'application/pdf' }), 'source.pdf');
form.set('metadata', JSON.stringify(metadata));
const registered = await request(new URL('/api/admin/knowledge/documents', api), {
  method: 'POST',
  headers: auth,
  body: form,
});
const id = registered.version.id;
if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('INVALID_VERSION_ID');
console.log(
  JSON.stringify({
    versionId: id,
    duplicate: registered.duplicate,
    state: registered.version.state,
  }),
);
if (['ready', 'retired', 'review_required'].includes(registered.version.state))
  process.exit(0);
const job = await request(new URL('/extract', parser), {
  method: 'POST',
  headers: { ...parserAuth, 'Content-Type': 'application/pdf' },
  body: bytes,
});
if (!/^[a-f0-9]{64}$/.test(job.jobId)) throw new Error('INVALID_JOB_ID');
let status = job;
const deadline = Date.now() + 330000;
while (status.state !== 'complete') {
  if (status.state === 'failed' || Date.now() > deadline)
    throw new Error(`Extraction did not complete: ${status.code || status.state}`);
  await new Promise((r) => setTimeout(r, 2000));
  status = await request(new URL(`/jobs/${job.jobId}`, parser), { headers: parserAuth });
}
const artifact = await request(new URL(`/jobs/${job.jobId}/artifact`, parser), {
  headers: parserAuth,
});
await mkdir(values.output!, { recursive: true });
await writeFile(join(values.output!, `${id}.json`), JSON.stringify(artifact));
await request(new URL(`/api/admin/knowledge/documents/${id}/ingest`, api), {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/json' },
  body: JSON.stringify(artifact),
});
let verified = { state: 'indexing' };
const verifyDeadline = Date.now() + 60000;
while (verified.state === 'indexing' && Date.now() < verifyDeadline) {
  verified = await request(new URL(`/api/admin/knowledge/documents/${id}/verify`, api), {
    method: 'POST',
    headers: auth,
  });
  if (verified.state === 'indexing') await new Promise((r) => setTimeout(r, 2000));
}
console.log(
  JSON.stringify({
    versionId: id,
    ...verified,
    next: 'Review source, extracted artifact, warnings and chunks before explicitly calling /publish. No automatic publication.',
  }),
);
