import { Hono } from 'hono';
import { handleError } from '../src/utils/http';
import { it, expect, vi } from 'vitest';
import { z } from 'zod';
import { operation } from '../src/utils/operation';
import { AppError } from '../src/utils/errors';

it('reports a failed stage and reference without logging payloads or raw errors', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const result = await operation(
      'KNOWLEDGE_SOURCE_STORAGE_FAILED',
      'Could not store the PDF.',
      async () => {
        throw new Error('private patient notes, document text and SQL values');
      },
    ).catch((error: unknown) => error);
    expect(result).toBeInstanceOf(AppError);
    expect(result).toMatchObject({
      status: 503,
      code: 'KNOWLEDGE_SOURCE_STORAGE_FAILED',
      message: 'Could not store the PDF.',
      referenceId: expect.any(String),
    });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(
      /private patient|document text|SQL values/,
    );
    expect(JSON.stringify(log.mock.calls)).toContain('operation_failed');
  } finally {
    log.mockRestore();
  }
});

it('preserves validation and expected application errors', async () => {
  const expected = new AppError(409, 'VERSION_CONFLICT', 'Version conflict.');
  await expect(
    operation('FAILED', 'Failure.', async () => {
      throw expected;
    }),
  ).rejects.toBe(expected);
  await expect(
    operation('FAILED', 'Failure.', async () => z.string().parse(1)),
  ).rejects.toBeInstanceOf(z.ZodError);
});

it('attaches a reference and safe upload stage to unexpected failures', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const app = new Hono<{ Variables: { knowledgeUploadStage: string } }>();
    app.get('/upload', (c) => {
      c.set('knowledgeUploadStage', 'validate_metadata');
      throw new TypeError(
        'private source content\n    at get (/private/PatientRecord.ts:42:8)',
      );
    });
    app.onError(handleError);
    const response = await app.request('/upload');
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toMatchObject({
      error: {
        code: 'INTERNAL_ERROR',
        referenceId: expect.any(String),
        stage: 'validate_metadata',
      },
    });
    expect(JSON.stringify(body)).not.toContain('private source');
    expect(JSON.stringify(log.mock.calls)).not.toContain('private source');
    expect(JSON.stringify(log.mock.calls)).not.toContain('PatientRecord');
  } finally {
    log.mockRestore();
  }
});
