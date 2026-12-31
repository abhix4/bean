import { knowledgeEndpoint } from './endpoint.ts';
import { parseArgs } from 'node:util';
import { readFileSync } from 'node:fs';
import { LocalKnowledge, type LocalConfig } from './local.ts';
import { syncLocal, cloudCommand } from './sync.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    local: { type: 'boolean' },
    offline: { type: 'boolean' },
    file: { type: 'string' },
    metadata: { type: 'string' },
    state: { type: 'string', default: '.bean-knowledge' },
    job: { type: 'string' },
    python: { type: 'string' },
    config: { type: 'string' },
    api: { type: 'string' },
    query: { type: 'string' },
    notes: { type: 'string' },
    'allow-model-downloads': { type: 'boolean', default: false },
    baseline: { type: 'string' },
    'accept-uncertain': { type: 'boolean', default: false },
    help: { type: 'boolean' },
  },
});
if (values.help) {
  console.log(
    'knowledge:ingest [ingest|resume|status|failures|retry|cancel|estimate|budget|sync|cloud-status|embed|review|search|cleanup] --state DIR --job ID\nIngest: --file PDF --metadata JSON [--python PYTHON] [--config JSON]\nSync: --api HTTPS_URL [BEAN_AUTH_TOKEN env]. Offline is the default. No automatic cloud publication.',
  );
} else {
  const command = positionals[0] || 'ingest',
    local = new LocalKnowledge(values.state!);
  try {
    if (values.offline && values['allow-model-downloads'])
      throw new Error('OFFLINE_AND_MODEL_DOWNLOAD_FLAGS_CONFLICT');
    if (values.offline && ['sync', 'budget', 'cloud-status'].includes(command))
      throw new Error('OFFLINE_MODE_BLOCKS_CLOUD_COMMAND');
    if (values.offline && command === 'cancel' && values.api)
      throw new Error('OFFLINE_MODE_BLOCKS_CLOUD_COMMAND');
    let id = values.job;
    if (command === 'budget') {
      if (!values.api)
        throw new Error(
          'Budget reconciliation requires explicit --api. Local estimates use the estimate command.',
        );
      const target = knowledgeEndpoint(values.api);
      const response = await fetch(new URL('/api/admin/knowledge/cloud-budget', target), {
        redirect: 'error',
        signal: AbortSignal.timeout(180000),
        method: values.baseline ? 'PUT' : 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.BEAN_AUTH_TOKEN
            ? { Authorization: `Bearer ${process.env.BEAN_AUTH_TOKEN}` }
            : {}),
        },
        ...(values.baseline ? { body: readFileSync(values.baseline, 'utf8') } : {}),
      });
      const body = await response.json();
      console.log(JSON.stringify(body, null, 2));
      if (!response.ok) process.exitCode = 1;
    } else if (command === 'ingest') {
      if (!values.file || !values.metadata)
        throw new Error('Use --file PDF --metadata metadata.json. See --help.');
      const config: Partial<LocalConfig> = values.config
        ? JSON.parse(readFileSync(values.config, 'utf8'))
        : {};
      if (values.python || process.env.BEAN_KNOWLEDGE_PYTHON)
        config.python = values.python || process.env.BEAN_KNOWLEDGE_PYTHON;
      config.offline = !values['allow-model-downloads'];
      const job = await local.create(
        values.file,
        JSON.parse(readFileSync(values.metadata, 'utf8')),
        config,
      );
      id = job.id;
      console.log(JSON.stringify({ jobId: id, state: job.state }));
      console.log(JSON.stringify(await local.resume(id)));
    } else {
      if (!id) throw new Error('--job ID is required');
      switch (command) {
        case 'resume':
        case 'retry':
          console.log(
            JSON.stringify(await local.resume(id, command === 'retry', values.offline)),
          );
          break;
        case 'status':
        case 'failures':
          console.log(JSON.stringify(local.progress(id), null, 2));
          break;
        case 'estimate':
          console.log(
            JSON.stringify(
              local.estimate(
                id,
                values.baseline
                  ? JSON.parse(readFileSync(values.baseline, 'utf8'))
                  : undefined,
              ),
              null,
              2,
            ),
          );
          break;
        case 'cancel':
          local.cancel(id);
          console.log(
            JSON.stringify(
              values.api
                ? await cloudCommand(
                    local,
                    id,
                    values.api,
                    'cancel',
                    process.env.BEAN_AUTH_TOKEN,
                  )
                : {
                    state: 'cancelled',
                    note: 'If synchronized, also pass --api to cancel the cloud attempt.',
                  },
            ),
          );
          break;
        case 'sync':
          if (!values.api)
            throw new Error('Explicit --api is required for opt-in synchronization.');
          console.log(
            JSON.stringify(
              await syncLocal(
                local,
                id,
                values.api,
                process.env.BEAN_AUTH_TOKEN,
                values['accept-uncertain'],
              ),
            ),
          );
          break;
        case 'cloud-status':
          if (!values.api) throw new Error('--api is required');
          console.log(
            JSON.stringify(
              await cloudCommand(
                local,
                id,
                values.api,
                'status',
                process.env.BEAN_AUTH_TOKEN,
              ),
            ),
          );
          break;
        case 'embed':
          console.log(JSON.stringify(await local.embedOffline(id)));
          break;
        case 'review':
          if (!values.notes)
            throw new Error(
              '--notes is required after reviewing original and extracted passages',
            );
          local.review(id, values.notes);
          console.log(JSON.stringify({ reviewed: true, cloudApproved: false }));
          break;
        case 'search':
          if (!values.query) throw new Error('--query is required');
          console.log(
            JSON.stringify(await local.searchOffline(id, values.query), null, 2),
          );
          break;
        case 'cleanup':
          console.log(JSON.stringify(local.cleanup(id)));
          break;
        default:
          throw new Error('Unknown command; see --help');
      }
    }
  } finally {
    local.close();
  }
}
