import { createMedicalRoutes } from './routes/medical';
import { createReportRoutes } from './routes/reports';
import { reportConfig, type ReportEnvironment } from './services/reports/storage.service';
import { createAgentRoutes } from './routes/agent';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { repository } from './repositories/health';
import { healthRoutes } from './routes/health';
import { handleError } from './utils/http';
import { verifyFirebaseToken } from './middleware/firebase';
import { consumeDocumentJobs } from './services/documents/queue';
import { createKnowledgeRoutes } from './routes/knowledge';
import type { KnowledgeEnvironment } from './services/knowledge/adapters';
type Env = ReportEnvironment &
  KnowledgeEnvironment & {
    DB: D1Database;
    DEMO_MODE?: string;
    FIREBASE_PROJECT_ID?: string;
    AGENT_HISTORY_MESSAGES?: string;
    AGENT_CONTEXT_CHARS?: string;
    AGENT_TIMEOUT_MS?: string;
    AUTH_JWKS_URL?: string;
    AUTH_ISSUER?: string;
    AUTH_AUDIENCE?: string;
  };
const app = new Hono<{
  Bindings: Env;
  Variables: {
    userId: string;
  };
}>();
app.use('/api/*', async (c, next) =>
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
const limits = new Map<
  string,
  {
    n: number;
    until: number;
  }
>();
app.use('/api/*', async (c, next) => {
  let uid = '';
  const local = ['localhost', '127.0.0.1'].includes(new URL(c.req.url).hostname);
  if (c.env.FIREBASE_PROJECT_ID) {
    const token = c.req.header('Authorization')?.replace(/^Bearer /, '') || '';
    try {
      uid = await verifyFirebaseToken(token, c.env.FIREBASE_PROJECT_ID);
    } catch {
      return c.json(
        {
          error: {
            code: 'UNAUTHENTICATED',
            message: 'Your session has expired. Please sign in again.',
          },
        },
        401,
      );
    }
  } else if (c.env.DEMO_MODE === 'true' && local && !c.req.header('Authorization'))
    uid = 'demo';
  else {
    if (!c.env.AUTH_JWKS_URL || !c.env.AUTH_ISSUER || !c.env.AUTH_AUDIENCE)
      return c.json(
        {
          error: { code: 'NOT_CONFIGURED', message: 'Authentication is not configured' },
        },
        503,
      );
    try {
      const token = c.req.header('Authorization')?.replace(/^Bearer /, '') || '';
      const { payload } = await jwtVerify(
        token,
        createRemoteJWKSet(new URL(c.env.AUTH_JWKS_URL)),
        { issuer: c.env.AUTH_ISSUER, audience: c.env.AUTH_AUDIENCE },
      );
      uid = payload.sub || '';
    } catch {
      return c.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Sign in required' } },
        401,
      );
    }
  }
  if (!uid)
    return c.json(
      { error: { code: 'UNAUTHENTICATED', message: 'Sign in required' } },
      401,
    );
  const now = Date.now();
  for (const [k, v] of limits) if (v.until < now) limits.delete(k);
  const rate = limits.get(uid) || { n: 0, until: now + 60000 };
  if (++rate.n > 60)
    return c.json(
      {
        error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again shortly.' },
      },
      429,
    );
  limits.set(uid, rate);
  c.set('userId', uid);
  const r = repository(c.env.DB, uid);
  await r.ensureProfile(
    uid === 'demo' ? 'Alex' : 'Friend',
    uid === 'demo' ? 'Asia/Kolkata' : 'UTC',
  );
  const profile = await r.profile();
  if (
    profile.deletionRequestedAt &&
    !(c.req.method === 'DELETE' && new URL(c.req.url).pathname === '/api/profile')
  )
    return c.json(
      {
        error: {
          code: 'ACCOUNT_DELETING',
          message:
            'Account deletion is incomplete. Retry Delete all my data to finish cleanup.',
        },
      },
      409,
    );
  await next();
});
app.onError(handleError);
app.notFound((c) =>
  c.json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found' } }, 404),
);
app.route('/api', createReportRoutes());
app.route('/api', createMedicalRoutes());
app.route('/api', healthRoutes);
app.route('/api', createAgentRoutes());
app.route('/api', createKnowledgeRoutes());
export default Object.assign(app, {
  async queue(batch: MessageBatch<unknown>, env: Env) {
    await consumeDocumentJobs([...batch.messages], env);
  },
});
