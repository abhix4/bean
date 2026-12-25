import { bodyLimit } from 'hono/body-limit';
import { createMiddleware } from 'hono/factory';
import { reportConfig } from '../services/reports/storage.service';
import type { WorkerEnv } from '../environment';

export const limitRequestBody = createMiddleware<WorkerEnv>(async (c, next) =>
  bodyLimit({
    maxSize:
      c.req.method === 'PUT' &&
      /^\/api\/admin\/knowledge\/sync\//.test(new URL(c.req.url).pathname)
        ? 1024 * 1024
        : c.req.method === 'POST' &&
            new URL(c.req.url).pathname === '/api/admin/knowledge/documents'
          ? 10 * 1024 * 1024 + 65536
          : c.req.method === 'POST' &&
              /^\/api\/admin\/knowledge\/documents\/[a-f0-9]{64}\/ingest$/.test(
                new URL(c.req.url).pathname,
              )
            ? 2 * 1024 * 1024
            : c.req.method === 'POST' &&
                ['/api/reports', '/api/documents'].includes(new URL(c.req.url).pathname)
              ? reportConfig(c.env).maxBytes + 65536
              : /^\/api\/(prescriptions|medications)(?:\/|$)/.test(
                    new URL(c.req.url).pathname,
                  )
                ? 65536
                : 32768,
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
