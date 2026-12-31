import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { reportConfig } from '../services/reports/storage.service';
import type { WorkerEnv } from '../environment';

const KiB = 1024;
const MiB = 1024 * KiB;
const multipartOverhead = 64 * KiB;

function requestLimit(method: string, path: string, env: WorkerEnv['Bindings']) {
  if (method === 'PUT' && path.startsWith('/api/admin/knowledge/sync/')) return MiB;
  if (method === 'POST') {
    if (path === '/api/admin/knowledge/documents') return 10 * MiB + multipartOverhead;
    if (/^\/api\/admin\/knowledge\/documents\/[a-f0-9]{64}\/ingest$/.test(path))
      return 2 * MiB;
    if (path === '/api/reports' || path === '/api/documents')
      return reportConfig(env).maxBytes + multipartOverhead;
  }
  return /^\/api\/(prescriptions|medications)(?:\/|$)/.test(path) ? 64 * KiB : 32 * KiB;
}

export const limitRequestBody = createMiddleware<WorkerEnv>(async (c, next) =>
  bodyLimit({
    maxSize: requestLimit(c.req.method, c.req.path, c.env),
    onError: (ctx) =>
      ctx.json(
        {
          error: {
            code: 'REQUEST_TOO_LARGE',
            message: 'Request exceeds the upload or input limit.',
          },
        },
        413,
      ),
  })(c, next),
);
