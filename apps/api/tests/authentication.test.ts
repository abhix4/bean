import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../src';

const { profile } = vi.hoisted(() => ({
  profile: vi.fn(async () => ({ deletionRequestedAt: null as string | null })),
}));
vi.mock('../src/repositories/health', () => ({
  repository: () => ({ ensureActiveProfile: profile }),
}));

const demo = { DEMO_MODE: 'true', DB: {} as D1Database };
const oidc = {
  ...demo,
  AUTH_ISSUER: 'https://issuer.example',
  AUTH_AUDIENCE: 'bean',
  AUTH_JWKS_URL: 'https://issuer.example/keys',
};
const endpoint = 'http://localhost/api/check-authentication';

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  profile.mockClear();
});

describe('Worker authentication and request limits', () => {
  it('rejects cross-site demo access and never falls back to demo when auth is configured', async () => {
    for (const headers of [
      { Origin: 'https://other.example' },
      { 'Sec-Fetch-Site': 'cross-site' },
    ] as HeadersInit[]) {
      const result = await app.request(endpoint, { headers }, demo);
      expect(result.status).toBe(403);
      expect(result.headers.get('Cache-Control')).toContain('no-store');
    }
    expect((await app.request(endpoint, {}, oidc)).status).toBe(401);
    expect(
      (await app.request(endpoint, {}, { ...demo, AUTH_AUDIENCE: 'bean' })).status,
    ).toBe(503);
    expect((await app.request('https://example.com/api/profile', {}, demo)).status).toBe(
      503,
    );
    expect(profile).not.toHaveBeenCalled();
  });

  it('verifies bearer credentials and reuses the configured JWKS resolver', async () => {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwk = await exportJWK(publicKey);
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => Response.json({ keys: [jwk] }));
    const token = (claims: Record<string, unknown>) =>
      new SignJWT({
        iss: oidc.AUTH_ISSUER,
        aud: oidc.AUTH_AUDIENCE,
        sub: 'synthetic-oidc',
        exp: Math.floor(Date.now() / 1000) + 300,
        ...claims,
      })
        .setProtectedHeader({ alg: 'RS256' })
        .sign(privateKey);
    const request = (Authorization: string) =>
      app.request(endpoint, { headers: { Authorization } }, oidc);
    const valid = await token({});
    expect((await request(valid)).status).toBe(401);
    for (const claims of [
      { exp: undefined },
      { exp: 0 },
      { sub: ' ' },
      { sub: 42 },
      { sub: 'x'.repeat(201) },
      { aud: 'other' },
      { iss: 'other' },
    ]) {
      expect((await request('Bearer ' + (await token(claims)))).status).toBe(401);
    }
    expect(profile).not.toHaveBeenCalled();
    // The test route is intentionally absent. Reaching 404 requires successful authentication.
    expect((await request('Bearer ' + valid)).status).toBe(404);
    expect((await request('bearer ' + valid)).status).toBe(404);
    expect(profile).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('applies no-store before rejecting an oversized streamed request', async () => {
    const response = await app.request(
      endpoint,
      { method: 'POST', body: 'x'.repeat(32769) },
      demo,
    );
    expect(response.status).toBe(413);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(profile).not.toHaveBeenCalled();
  });

  it('returns an actionable retry window and allows the next window at the exact boundary', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const start = Date.now();
    profile.mockResolvedValueOnce({ deletionRequestedAt: 'pending' });
    expect((await app.request(endpoint, {}, demo)).status).toBe(409);
    for (let i = 1; i < 60; i++)
      expect((await app.request(endpoint, {}, demo)).status).toBe(404);
    const throttled = await app.request(endpoint, {}, demo);
    expect(throttled.status).toBe(429);
    expect(throttled.headers.get('Retry-After')).toBe('60');
    vi.setSystemTime(start + 60000);
    expect((await app.request(endpoint, {}, demo)).status).toBe(404);
  });
});
