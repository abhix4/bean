import assert from 'node:assert/strict';
const root = process.env.BEAN_API_URL || 'http://localhost:8787/api/';
async function call(path, method = 'GET', body, key) {
  const res = await fetch(root + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(process.env.BEAN_ID_TOKEN
        ? { Authorization: `Bearer ${process.env.BEAN_ID_TOKEN}` }
        : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}
const profile = await call('profile');
assert.equal(profile.status, 200);
const p = profile.data.data;
assert.ok(p.timezone);
const payload = {
  amountMl: 123,
  fluidType: 'Water',
  measuredAt: new Date().toISOString(),
};
const key = crypto.randomUUID();
const a = await call('fluids', 'POST', payload, key);
assert.equal(a.status, 201);
const b = await call('fluids', 'POST', payload, key);
assert.equal(a.data.data.id, b.data.data.id);
const records = await call('fluids');
assert.equal(records.data.data.filter((r) => r.id === a.data.data.id).length, 1);
assert.equal(
  (await call('fluids', 'POST', { ...payload, userId: 'victim' }, crypto.randomUUID()))
    .status,
  400,
);
assert.equal(
  (await call('fluids/' + a.data.data.id, 'PATCH', { ...payload, amountMl: 124 })).status,
  200,
);
assert.equal((await call('fluids/' + a.data.data.id, 'DELETE')).status, 200);
assert.equal(
  (await call('fluids')).data.data.some((r) => r.id === a.data.data.id),
  false,
);
assert.equal((await call('conversations/' + crypto.randomUUID())).status, 404);
assert.equal((await call('summary/daily')).status, 200);
console.log(
  'API smoke checks passed: profile, CRUD, idempotency, ownership input, missing conversation, daily summary.',
);
