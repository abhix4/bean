import { describe, expect, it, vi } from 'vitest';
import { APICallError } from 'ai';
import { z } from 'zod';
import {
  extractionFailure,
  logExtractionFailure,
} from '../src/services/reports/extraction-failure';
import { AppError } from '../src/utils/errors';
import { Hono } from 'hono';
import { handleError } from '../src/utils/http';
import { reportConfig } from '../src/services/reports/storage.service';
function provider(statusCode?: number) {
  return new APICallError({
    message: 'private patient text and secret key',
    url: 'https://example.invalid?key=private',
    requestBodyValues: { document: 'private medical text' },
    responseBody: 'private model output',
    statusCode,
  });
}
describe('document failure diagnostics', () => {
  it('allows longer document processing without silently capping it at 90 seconds', () => {
    const env = { DB: {} as D1Database };
    expect(reportConfig(env).timeoutMs).toBe(180000);
    expect(reportConfig({ ...env, REPORT_TIMEOUT_MS: '240000' }).timeoutMs).toBe(240000);
    expect(reportConfig({ ...env, REPORT_TIMEOUT_MS: '999999' }).timeoutMs).toBe(300000);
    expect(reportConfig({ ...env, REPORT_TIMEOUT_MS: '1000' }).timeoutMs).toBe(1000);
  });
  it('distinguishes the processing deadline from client cancellation', () => {
    expect(extractionFailure(new Error('stopped'), true, 'model', 'timeout').code).toBe(
      'EXTRACTION_TIMEOUT',
    );
    expect(extractionFailure(new Error('stopped'), true, 'model', 'cancelled').code).toBe(
      'EXTRACTION_INTERRUPTED',
    );
  });
  it.each([
    [429, 'MODEL_RATE_LIMIT', 429],
    [401, 'MODEL_AUTH_ERROR', 503],
    [403, 'MODEL_AUTH_ERROR', 503],
    [404, 'MODEL_NOT_FOUND', 503],
    [408, 'MODEL_TIMEOUT', 504],
    [504, 'MODEL_TIMEOUT', 504],
    [500, 'MODEL_UNAVAILABLE', 503],
    [503, 'MODEL_UNAVAILABLE', 503],
    [400, 'MODEL_REQUEST_REJECTED', 503],
    [undefined, 'MODEL_CONNECTION_FAILED', 503],
  ] as const)(
    'maps provider status %s without exposing provider content',
    (status, code, http) => {
      const result = extractionFailure(provider(status), false, 'model');
      expect(result).toMatchObject({ code, status: http });
      expect(result.message).not.toMatch(/private|secret|clearer/i);
    },
  );
  it('distinguishes malformed output, timeouts and draft persistence errors', () => {
    const invalid = z.string().safeParse(null);
    expect(extractionFailure(invalid.error, false, 'validate_output').code).toBe(
      'INVALID_EXTRACTION',
    );
    expect(extractionFailure(new Error('private'), true, 'model').code).toBe(
      'EXTRACTION_INTERRUPTED',
    );
    expect(
      extractionFailure(new TypeError('fetch failed: private'), false, 'model').code,
    ).toBe('MODEL_CONNECTION_FAILED');
    expect(extractionFailure(new Error('private'), false, 'save_draft').code).toBe(
      'EXTRACTION_SAVE_FAILED',
    );
  });
  it('preserves existing file and permission errors', () => {
    const error = new AppError(
      403,
      'PDF_EXTRACTION_RESTRICTED',
      'This PDF does not allow extraction.',
    );
    expect(extractionFailure(error, false, 'validate_file')).toBe(error);
  });
  it('logs only allowlisted diagnostic metadata and correlates it with the HTTP error', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const cause = provider(503);
      const failure = extractionFailure(cause, false, 'model');
      failure.referenceId = logExtractionFailure(cause, failure, 'laboratory', 'model');
      const diagnostic = JSON.parse(String(log.mock.calls[0][0]));
      expect(diagnostic).toEqual({
        event: 'document_processing_failed',
        referenceId: failure.referenceId,
        operation: 'laboratory',
        stage: 'model',
        code: 'MODEL_UNAVAILABLE',
        providerStatus: 503,
      });
      expect(JSON.stringify(log.mock.calls)).not.toMatch(
        /private|secret|example.invalid/,
      );
      const app = new Hono();
      app.onError(handleError);
      app.get('/', () => {
        throw failure;
      });
      const response = await app.request('/');
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        error: {
          code: 'MODEL_UNAVAILABLE',
          message: failure.message,
          referenceId: failure.referenceId,
        },
      });
    } finally {
      log.mockRestore();
    }
  });
});
