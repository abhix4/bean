import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { repository } from '../repositories/health';
import { verifyFirebaseToken } from './firebase';
import type { WorkerEnv } from '../environment';

const limits = new Map<
  string,
  {
    n: number;
    until: number;
  }
>();
export const authenticateRequest = createMiddleware<WorkerEnv>(async (c, next) => {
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
