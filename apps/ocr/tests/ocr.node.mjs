import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';
import { extractDocument } from '../engine.mjs';
import { createOcrServer } from '../server.mjs';
const fixture = (name) =>
  readFile(new URL('../../api/tests/fixtures/reports/' + name, import.meta.url));
test('embedded PDF text retains page numbers and table coordinates', async () => {
  const result = await extractDocument(await fixture('renal.pdf'), 'application/pdf');
  assert.equal(result.strategy, 'embedded_text');
  assert.match(result.pages[0].text, /Creatinine/i);
  assert.ok(result.pages[0].runs.length > 5);
  assert.equal(result.pages[0].page, 1);
});
test('multipage PDFs keep original page boundaries', async () => {
  const result = await extractDocument(await fixture('multipage.pdf'), 'application/pdf');
  assert.deepEqual(
    result.pages.map((page) => page.page),
    [1, 2],
  );
});
test('scanned PDFs are rendered and OCRed locally', async () => {
  const result = await extractDocument(await fixture('scanned.pdf'), 'application/pdf');
  assert.equal(result.strategy, 'ocr');
  assert.match(result.pages[0].text, /creatinine/i);
  assert.ok(result.pages[0].runs.length);
});
test('images are OCRed without a cloud OCR key', async () => {
  const canvas = createCanvas(1400, 300);
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 1400, 300);
  context.fillStyle = '#000';
  context.font = '52px sans-serif';
  context.fillText('Creatinine 1.4 mg/dL', 50, 100);
  const result = await extractDocument(await canvas.encode('png'), 'image/png');
  assert.match(result.pages[0].text, /creatinine\s+1\.4\s+mg/i);
});
test('page limits stop oversized PDFs instead of silently dropping pages', async () => {
  await assert.rejects(
    extractDocument(await fixture('multipage.pdf'), 'application/pdf', { maxPages: 1 }),
    { code: 'OCR_PAGE_LIMIT' },
  );
});
test('HTTP OCR service authenticates requests and runs the isolated worker', async (t) => {
  const server = createOcrServer({ token: 'synthetic-test-token' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const url = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(url + '/ocr', { method: 'POST' })).status, 401);
  const response = await fetch(url + '/ocr', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer synthetic-test-token',
      'Content-Type': 'application/pdf',
    },
    body: await fixture('renal.pdf'),
  });
  assert.equal(response.status, 200);
  assert.match((await response.json()).data.pages[0].text, /Creatinine/i);
});

test('OCR deadline terminates its worker and returns a timeout', async (t) => {
  const server = createOcrServer({ token: 'synthetic-test-token', timeoutMs: 5 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  const url = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(url + '/ocr', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer synthetic-test-token',
      'Content-Type': 'application/pdf',
    },
    body: await fixture('renal.pdf'),
  });
  assert.equal(response.status, 504);
  assert.equal((await response.json()).error.code, 'OCR_TIMEOUT');
  assert.equal((await fetch(url + '/health')).status, 200);
});
