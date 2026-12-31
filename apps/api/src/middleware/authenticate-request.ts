import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { repository } from '../repositories/health';
import { verifyFirebaseToken } from './firebase';
import type { WorkerEnv } from '../environment';

const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
let resolver: { url: string; keys: ReturnType<typeof createRemoteJWKSet> } | undefined;

function oidcKeys(url: string) {
  if (resolver?.url !== url) {
    const endpoint = new URL(url);
    if (
      endpoint.username ||
      endpoint.password ||
      (endpoint.protocol !== 'https:' &&
        !(endpoint.protocol === 'http:' && loopback.has(endpoint.hostname)))
    ) {
      throw new Error('Invalid key endpoint');
    }
    // Keep jose's rotation and cooldown state across requests in this isolate.
    resolver = { url, keys: createRemoteJWKSet(endpoint) };
  }
  return resolver.keys;
}

const limits = new Map<string, { n: number; until: number }>();

function retryAfter(uid: string, now: number) {
  // Fixed windows expire in insertion order. Only visit the expired prefix.
  for (const [key, rate] of limits) {
    if (rate.until > now) break;
    limits.delete(key);
  }
  let rate = limits.get(uid);
  if (!rate) {
    if (limits.size >= 10000) return 60;
    rate = { n: 0, until: now + 60000 };
    limits.set(uid, rate);
  }
  return ++rate.n > 60 ? Math.ceil((rate.until - now) / 1000) : 0;
}

export const authenticateRequest = createMiddleware<WorkerEnv>(async (c, next) => {
  const env = c.env;
  const url = new URL(c.req.url);
  const authorization = c.req.header('Authorization');
  const token = authorization?.match(/^Bearer +([^\s]+)$/i)?.[1];
  const configuredOidc = env.AUTH_JWKS_URL || env.AUTH_ISSUER || env.AUTH_AUDIENCE;
  const demo =
    !env.FIREBASE_PROJECT_ID &&
    !configuredOidc &&
    env.DEMO_MODE === 'true' &&
    loopback.has(url.hostname) &&
    authorization === undefined;
  const unauthenticated = () =>
    c.json(
      {
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Your session has expired. Please sign in again.',
        },
      },
      401,
    );
  let uid: string;
  if (demo) {
    const origin = c.req.header('Origin');
    const origins = (
      env.KNOWLEDGE_STUDIO_ORIGINS ?? 'http://127.0.0.1:5173,http://localhost:5173'
    ).split(',');
    if (
      c.req.header('Sec-Fetch-Site') === 'cross-site' ||
      (origin && origin !== url.origin && !origins.includes(origin))
    ) {
      return c.json(
        { error: { code: 'ORIGIN_DENIED', message: 'Local demo access only.' } },
        403,
      );
    }
    uid = 'demo';
  } else if (env.FIREBASE_PROJECT_ID) {
    if (!token) return unauthenticated();
    try {
      uid = await verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID);
    } catch {
      return unauthenticated();
    }
  } else {
    if (!env.AUTH_JWKS_URL || !env.AUTH_ISSUER || !env.AUTH_AUDIENCE)
      return c.json(
        {
          error: { code: 'NOT_CONFIGURED', message: 'Authentication is not configured' },
        },
        503,
      );
    if (!token) return unauthenticated();
    try {
      const { payload } = await jwtVerify(token, oidcKeys(env.AUTH_JWKS_URL), {
        issuer: env.AUTH_ISSUER,
        audience: env.AUTH_AUDIENCE,
        requiredClaims: ['exp', 'sub'],
      });
      if (
        typeof payload.sub !== 'string' ||
        !payload.sub.trim() ||
        payload.sub.length > 200
      )
        return unauthenticated();
      uid = payload.sub;
    } catch {
      return unauthenticated();
    }
  }
  const retry = retryAfter(uid, Date.now());
  if (retry) {
    c.header('Retry-After', String(retry));
    return c.json(
      {
        error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again shortly.' },
      },
      429,
    );
  }
  c.set('userId', uid);
  const profile = await repository(env.DB, uid).ensureActiveProfile(
    demo ? 'Alex' : 'Friend',
    demo ? 'Asia/Kolkata' : 'UTC',
  );
  if (
    profile.deletionRequestedAt &&
    !(c.req.method === 'DELETE' && url.pathname === '/api/profile')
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
