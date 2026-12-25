/** Explicit local-only maintenance. Wrangler is always invoked with --local. */
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
const { values } = parseArgs({
  options: {
    action: { type: 'string', default: 'validate' },
    'persist-to': { type: 'string', default: '/tmp/bean-knowledge-local-state' },
  },
});
if (!['migrate', 'backfill', 'rebuild', 'validate'].includes(values.action!))
  throw new Error('INVALID_LOCAL_FTS_ACTION');
const base = ['--filter', '@kidney/api', 'exec', 'wrangler', 'd1'];
const config = [
  '--config',
  'wrangler.knowledge-local.jsonc',
  '--local',
  '--persist-to',
  values['persist-to']!,
];
const sql =
  values.action === 'backfill'
    ? 'INSERT OR IGNORE INTO knowledge_chunks_fts(rowid,retrieval_text) SELECT rowid,retrieval_text FROM knowledge_chunks;'
    : values.action === 'rebuild'
      ? 'DELETE FROM knowledge_chunks_fts; INSERT INTO knowledge_chunks_fts(rowid,retrieval_text) SELECT rowid,retrieval_text FROM knowledge_chunks;'
      : "SELECT (SELECT count(*) FROM knowledge_chunks) AS chunks,(SELECT count(*) FROM knowledge_chunks_fts) AS indexed,(SELECT count(*) FROM knowledge_chunks c LEFT JOIN knowledge_chunks_fts f ON f.rowid=c.rowid WHERE f.rowid IS NULL OR f.retrieval_text<>c.retrieval_text) AS missing_or_stale,(SELECT count(*) FROM knowledge_chunks_fts f LEFT JOIN knowledge_chunks c ON c.rowid=f.rowid WHERE c.rowid IS NULL) AS orphaned; SELECT name FROM sqlite_master WHERE name LIKE 'knowledge_chunks_fts%'; INSERT INTO knowledge_chunks_fts(knowledge_chunks_fts) VALUES('integrity-check');";
const args =
  values.action === 'migrate'
    ? [...base, 'migrations', 'apply', 'KNOWLEDGE_DB', ...config]
    : [...base, 'execute', 'KNOWLEDGE_DB', ...config, '--command', sql];
if (values.action === 'validate') args.push('--json');
const result = spawnSync('pnpm', args, {
  encoding: 'utf8',
  stdio: values.action === 'validate' ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
});
process.exitCode = result.status ?? 1;

if (values.action === 'validate' && result.status === 0) {
  const reports = JSON.parse(result.stdout) as { results: Record<string, unknown>[] }[];
  const counts = reports[0].results[0];
  const names = new Set(reports[1].results.map((r) => r.name));
  const valid =
    counts.missing_or_stale === 0 &&
    counts.orphaned === 0 &&
    ['insert', 'update', 'delete'].every((name) =>
      names.has('knowledge_chunks_fts_' + name),
    );
  console.log(JSON.stringify({ localOnly: true, valid, ...counts }, null, 2));
  if (!valid) process.exitCode = 1;
}
