import { it, expect, vi } from 'vitest';
import { studioFixture, metadata, fixturePdf } from './studio-fixture';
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
      (await f.call('overview', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status,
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
      topics: ['updated-topic'],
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
    const links = await f.db.prepare('SELECT topic_id FROM knowledge_chunk_topics').all();
    expect(links.results).toEqual([
      { topic_id: 'updated-topic' },
      { topic_id: 'updated-topic' },
    ]);
    const chunks = await f.service.chunks(id, 2, 0);
    const focused = await f.call(
      'documents/' + id + '/chunks?limit=1&focus=' + chunks[1].id,
    );
    expect(await focused.json()).toMatchObject({
      offset: 1,
      data: [{ id: chunks[1].id }],
    });
    expect((await f.call('documents/' + id + '/chunks?focus=invalid')).status).toBe(400);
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
    await f.db
      .prepare(
        "UPDATE knowledge_chunks SET status='retired_vector_removed' WHERE kind='child'",
      )
      .run();
    expect((await f.call('documents/' + id + '/retire', post({}))).status).toBe(200);
    expect(
      (await f.call('documents/' + id + '/lifecycle', post({ state: 'archived' })))
        .status,
    ).toBe(200);
    expect((await f.service.version(id)).state).toBe('archived');
    expect(
      await f.db
        .prepare("SELECT status FROM knowledge_chunks WHERE kind='child'")
        .first(),
    ).toMatchObject({ status: 'retired_vector_removed' });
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

it('opens Studio without embedding credentials and reports missing credentials only for search', async () => {
  const f = await studioFixture();
  try {
    delete f.env.KNOWLEDGE_PARSER_TOKEN;
    expect((await f.call('overview')).status).toBe(200);
    expect((await f.call('documents')).status).toBe(200);
    const search = await f.call('search', post({ query: 'kidney function' }));
    expect(search.status).toBe(503);
    expect(await search.json()).toMatchObject({
      error: { code: 'KNOWLEDGE_LOCAL_CONFIG' },
    });
    expect(
      (await f.call('overview', { headers: { 'X-Test-User': 'ordinary' } })).status,
    ).toBe(403);
  } finally {
    await f.dispose();
  }
});

it('processes an uploaded source locally, requires review, then retrieves the published source', async () => {
  const f = await studioFixture();
  try {
    f.parserControl.longParagraph = true;
    const registered = await f.service.register(
      new File([fixturePdf()], 'source.pdf', { type: 'application/pdf' }),
      metadata,
      'admin',
    );
    const path = 'documents/' + registered.version.id + '/process';
    expect(
      (await f.call(path, { ...post({}), headers: { 'X-Test-User': 'ordinary' } }))
        .status,
    ).toBe(403);
    expect(
      (await f.call(path, { ...post({}), headers: { Origin: 'https://evil.example' } }))
        .status,
    ).toBe(403);
    expect((await f.call(path, post({}))).status).toBe(200);
    expect(await (await f.call(path)).json()).toMatchObject({ state: 'complete' });
    expect(await (await f.call(path + '/finish', post({}))).json()).toMatchObject({
      state: 'review_required',
    });
    expect(await (await f.call(path + '/finish', post({}))).json()).toMatchObject({
      state: 'review_required',
    });
    const search = () =>
      f.call('search', post({ query: 'filters blood', options: { mode: 'hybrid' } }));
    expect(await (await search()).json()).toMatchObject({ data: [] });
    expect(
      (
        await f.call(
          'documents/' + registered.version.id + '/publish',
          post({
            reviewedSourceAndExtraction: true,
            notes: 'Reviewed synthetic source and extraction.',
          }),
        )
      ).status,
    ).toBe(200);
    const result = (await (await search()).json()) as {
      data: { source: { documentVersionId: string } }[];
    };
    expect(
      result.data.some((r) => r.source.documentVersionId === registered.version.id),
    ).toBe(true);
    expect((await f.call(path, post({}))).status).toBe(409);
  } finally {
    await f.dispose();
  }
});

it('rejects mismatched extraction and reports a busy parser without publishing', async () => {
  const f = await studioFixture();
  try {
    const registered = await f.service.register(
      new File([fixturePdf()], 'source.pdf', { type: 'application/pdf' }),
      metadata,
      'admin',
    );
    const path = 'documents/' + registered.version.id + '/process';
    f.parserControl.busy = true;
    expect((await f.call(path, post({}))).status).toBe(409);
    f.parserControl.busy = false;
    expect((await f.call(path, post({}))).status).toBe(200);
    f.parserControl.corruptArtifact = true;
    const response = await f.call(path + '/finish', post({}));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      error: { code: 'SOURCE_HASH_MISMATCH' },
    });
    expect((await f.service.version(registered.version.id)).state).toBe('uploaded');
  } finally {
    await f.dispose();
  }
});

it('identifies an upload storage failure instead of returning a generic internal error', async () => {
  const f = await studioFixture();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    f.env.KNOWLEDGE_BUCKET = {
      put: async () => {
        throw new Error('synthetic storage failure with private details');
      },
    } as unknown as R2Bucket;
    const form = new FormData();
    form.set('file', new Blob([fixturePdf()], { type: 'application/pdf' }), 'source.pdf');
    form.set('metadata', JSON.stringify(metadata));
    const response = await f.call('documents', { method: 'POST', body: form });
    expect(response.status).toBe(503);
    const result = await response.json();
    expect(result).toMatchObject({
      error: { code: 'KNOWLEDGE_SOURCE_STORAGE_FAILED', referenceId: expect.any(String) },
    });
    expect(JSON.stringify(result)).not.toContain('private details');
    expect(
      (
        await f.db
          .prepare('SELECT COUNT(*) AS count FROM knowledge_document_versions')
          .first<{ count: number }>()
      )?.count,
    ).toBe(0);
  } finally {
    log.mockRestore();
    await f.dispose();
  }
});
