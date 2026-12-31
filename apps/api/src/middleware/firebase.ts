import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
// One cached resolver per Worker isolate; jose handles key rotation.
const keys = createRemoteJWKSet(
  new URL(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  ),
);
export async function verifyFirebaseToken(
  token: string,
  projectId: string,
  verificationKeys: JWTVerifyGetKey = keys,
) {
  const { payload } = await jwtVerify(token, verificationKeys, {
    algorithms: ['RS256'],
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
    requiredClaims: ['exp', 'iat', 'auth_time', 'sub'],
  });
  const now = Math.floor(Date.now() / 1000);
  if (
    typeof payload.sub !== 'string' ||
    !payload.sub.trim() ||
    payload.sub.length > 128 ||
    typeof payload.iat !== 'number' ||
    payload.iat > now ||
    typeof payload.auth_time !== 'number' ||
    payload.auth_time > now
  ) {
    throw new Error('Invalid Firebase identity');
  }
  return payload.sub;
}
