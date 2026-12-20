import { beforeAll, describe, expect, it } from 'vitest';
import { generateKeyPair, SignJWT } from 'jose';
import { verifyFirebaseToken } from '../apps/api/src/middleware/firebase';
import app from '../apps/api/src';
let pair: Awaited<ReturnType<typeof generateKeyPair>>;
beforeAll(async () => {
  pair = await generateKeyPair('RS256');
});
async function token(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    sub: 'firebase-user',
    iat: now - 5,
    auth_time: now - 10,
    exp: now + 300,
    iss: 'https://securetoken.google.com/bean-project',
    aud: 'bean-project',
    ...overrides,
  })
    .setProtectedHeader({ alg: 'RS256' })
    .sign(pair.privateKey);
}
describe('Firebase identity boundary', () => {
  it('accepts a verified identity for the configured project', async () => {
    expect(
      await verifyFirebaseToken(
        await token(),
        'bean-project',
        async () => pair.publicKey,
      ),
    ).toBe('firebase-user');
  });
  it.each([
    { sub: '' },
    { auth_time: Math.floor(Date.now() / 1000) + 300 },
    { iat: Math.floor(Date.now() / 1000) + 300 },
    { aud: 'other-project' },
    { iss: 'https://example.com' },
    { exp: 1 },
  ])('rejects invalid identity claims %j', async (payload) => {
    await expect(
      verifyFirebaseToken(
        await token(payload),
        'bean-project',
        async () => pair.publicKey,
      ),
    ).rejects.toThrow();
  });
  it('rejects malformed tokens without falling back to local demo', async () => {
    const result = await app.request(
      'http://localhost/api/profile',
      { headers: { Authorization: 'Bearer invalid-token' } },
      { FIREBASE_PROJECT_ID: 'bean-project', DEMO_MODE: 'true', DB: {} as D1Database },
    );
    expect(result.status).toBe(401);
  });
  it('requires a token even on localhost when Firebase is configured', async () => {
    const result = await app.request(
      'http://localhost/api/profile',
      {},
      { FIREBASE_PROJECT_ID: 'bean-project', DEMO_MODE: 'true', DB: {} as D1Database },
    );
    expect(result.status).toBe(401);
  });
});
