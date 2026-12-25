import { it, expect } from 'vitest';
import { studioFixture, metadata } from './studio-fixture';
const post = (value: unknown) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(value),
});
it('enforces admin access, version immutability, reviewed publication, history, archive and PDF boundaries', async () => {
  const f = await studioFixture();
  try {
    expect(
      (await f.call('overview', { headers: { 'X-Test-User': 'ordinary' } })).status,
    ).toBe(403);
    expect(
      (await f.call('overview', { headers: { 'X-Test-User': 'ordinary' } })).status,
    ).toBe(403);
    const unprocessed = await f.service.register(
      new File(['%PDF-unprocessed-fixture'], 'source.pdf', { type: 'application/pdf' }),
      { ...metadata, version: 'unprocessed' },
      'admin',
    );
    expect(
      (
        await f.call(
          'documents/' + unprocessed.version.id + '/lifecycle',
          post({ state: 'draft' }),
        )
      ).status,
    ).toBe(200);
    expect((await f.service.version(unprocessed.version.id)).state).toBe('uploaded');
    const id = await f.seed();
    for (const [path, body] of [
      ['documents/' + id + '/metadata', metadata],
      [
        'documents/' + id + '/publish',
        {
          reviewedSourceAndExtraction: true,
          notes: 'Attempted unauthorized publication',
        },
      ],
      ['documents/' + id + '/retire', {}],
      ['documents/' + id + '/lifecycle', { state: 'draft' }],
    ] as const) {
      const response = await f.call(path, {
        ...post(body),
        method: path.endsWith('metadata') ? 'PATCH' : 'POST',
        headers: { 'X-Test-User': 'ordinary', 'Content-Type': 'application/json' },
      });
      expect(response.status).toBe(403);
    }
    expect((await f.service.version(id)).state).toBe('review_required');
    for (const path of ['local/status', 'datasets', 'evaluations'])
      expect((await f.call(path)).status).toBe(404);

    expect((await f.call('documents/' + id + '/pdf')).headers.get('Content-Type')).toBe(
      'application/pdf',
    );
    expect(
      (
        await f.call(
          'documents/' + id + '/publish',
          post({ reviewedSourceAndExtraction: false, notes: 'Source reviewed' }),
        )
      ).status,
    ).toBe(400);
    const edited = {
      ...metadata,
      authors: ['A. Fixture'],
      attribution: 'Synthetic source attribution',
      license: 'Updated synthetic fixture license',
    };
    expect(
      (
        await f.call('documents/' + id + '/metadata', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(edited),
        })
      ).status,
    ).toBe(200);
    expect(JSON.parse((await f.service.version(id)).metadata_json)).toMatchObject({
      authors: edited.authors,
      attribution: edited.attribution,
      license: edited.license,
    });
    expect(
      (await f.call('documents/' + id + '/lifecycle', post({ state: 'draft' }))).status,
    ).toBe(200);
    expect(
      (
        await f.call(
          'documents/' + id + '/publish',
          post({
            reviewedSourceAndExtraction: true,
            notes: 'Reviewed source and extraction',
          }),
        )
      ).status,
    ).toBe(409);
    expect(
      (await f.call('documents/' + id + '/lifecycle', post({ state: 'review' }))).status,
    ).toBe(200);
    expect(
      (
        await f.call(
          'documents/' + id + '/publish',
          post({
            reviewedSourceAndExtraction: true,
            notes: 'Reviewed source and extraction',
          }),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await f.call('documents/' + id + '/metadata', {
          method: 'PATCH',
          body: JSON.stringify(edited),
        })
      ).status,
    ).toBe(409);
    expect(
      (await f.call('documents/' + id + '/lifecycle', post({ state: 'archived' })))
        .status,
    ).toBe(409);
    expect((await f.call('documents/' + id + '/retire', post({}))).status).toBe(200);
    expect(
      (await f.call('documents/' + id + '/lifecycle', post({ state: 'archived' })))
        .status,
    ).toBe(200);
    expect((await f.service.version(id)).state).toBe('archived');
    const history = (await (await f.call('documents/' + id + '/history')).json()) as {
      audit: unknown[];
    };
    expect(history.audit.length).toBeGreaterThan(5);
    expect((await f.call('overview')).status).toBe(200);
    expect(
      (await f.call('overview', { headers: { Origin: 'https://evil.example' } })).status,
    ).toBe(403);
  } finally {
    await f.dispose();
  }
}, 30000);

it('requires authentication at the production API boundary before knowledge storage access', async () => {
  const { default: app } = await import('../../apps/api/src/index');
  for (const headers of [{}, { Authorization: 'Bearer invalid' }]) {
    const response = await app.request(
      'http://127.0.0.1:8788/api/admin/knowledge/documents',
      { headers },
      { FIREBASE_PROJECT_ID: 'studio-auth-test', DEMO_MODE: 'false' } as never,
    );
    expect(response.status).toBe(401);
  }
});
