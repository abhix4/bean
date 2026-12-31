import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  documentBatches,
  documentText,
  readDocument,
} from '../src/services/documents/ocr-client';
import {
  configuredModel,
  documentModelName,
  hasModelCredentials,
} from '../src/agent/provider';
const env = {
  DB: {} as D1Database,
  OCR_SERVICE_URL: 'http://localhost:8790',
  OCR_SERVICE_TOKEN: 'synthetic-internal-token',
};
const input = {
  bytes: new Uint8Array([1, 2]),
  mimeType: 'application/pdf',
  pageCount: 1,
  signal: new AbortController().signal,
};
const data = {
  strategy: 'embedded_text',
  warnings: [],
  pages: [
    {
      page: 1,
      text: 'Creatinine 1.4 mg/dL',
      runs: [],
      method: 'embedded_text',
      reliable: true,
    },
  ],
};
function geminiResponse(output: unknown) {
  return Response.json({
    candidates: [
      {
        content: { role: 'model', parts: [{ text: JSON.stringify(output) }] },
        finishReason: 'STOP',
      },
    ],
    usageMetadata: {
      promptTokenCount: 100,
      candidatesTokenCount: 100,
      totalTokenCount: 200,
    },
  });
}
afterEach(() => vi.restoreAllMocks());
describe('Node OCR client and Gemini configuration', () => {
  it('uses Gemini only and requires a Gemini key', () => {
    expect(hasModelCredentials({})).toBe(false);
    expect(() => configuredModel({})).toThrow('GOOGLE_GENERATIVE_AI_API_KEY');
    expect(documentModelName({})).toBe('gemini-3.5-flash-lite');
    expect(
      typeof configuredModel({ GOOGLE_GENERATIVE_AI_API_KEY: 'synthetic-only' }),
    ).toBe('object');
  });
  it('retries transient provider failures but not rejected requests', async () => {
    const { APICallError } = await import('ai');
    const { withRateLimitRetry } = await import('../src/ai/retry');
    const transient = new APICallError({
      message: 'temporary outage',
      url: 'https://example.invalid',
      requestBodyValues: {},
      statusCode: 503,
      responseHeaders: { 'retry-after': '0' },
    });
    let attempts = 0;
    await expect(
      withRateLimitRetry(async () => {
        attempts++;
        if (attempts < 2) throw transient;
        return 'ok';
      }, input.signal),
    ).resolves.toBe('ok');
    expect(attempts).toBe(2);
    let rejectedAttempts = 0;
    await expect(
      withRateLimitRetry(async () => {
        rejectedAttempts++;
        throw new APICallError({
          message: 'bad request',
          url: 'https://example.invalid',
          requestBodyValues: {},
          statusCode: 400,
        });
      }, input.signal),
    ).rejects.toBeInstanceOf(APICallError);
    expect(rejectedAttempts).toBe(1);
  });
  it('routes Gemini requests through AI Gateway with the gateway token header', async () => {
    const { createReportExtractor } =
      await import('../src/ai/report-extraction/extractor');
    const { standardExtraction } = await import('./report-output-fixture');
    const calls: { url: string; headers: Headers }[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      calls.push({ url: String(url), headers: new Headers(init?.headers) });
      return geminiResponse(standardExtraction());
    });
    await createReportExtractor({
      ...env,
      GOOGLE_GENERATIVE_AI_API_KEY: 'synthetic-only',
      AI_GATEWAY_URL: 'https://gateway.ai.cloudflare.com/v1/acct/gw/google-ai-studio/',
      AI_GATEWAY_TOKEN: 'gateway-token',
    })(input);
    expect(calls[0].url).toBe(
      'https://gateway.ai.cloudflare.com/v1/acct/gw/google-ai-studio/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    expect(calls[0].headers.get('cf-aig-authorization')).toBe('Bearer gateway-token');
  });
  it('sends file bytes only to the authenticated OCR service', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ data }));
    expect(await readDocument(env, input)).toMatchObject(data);
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:8790/ocr',
      expect.objectContaining({
        headers: {
          'Content-Type': 'application/pdf',
          Authorization: 'Bearer synthetic-internal-token',
        },
        body: input.bytes,
        signal: input.signal,
      }),
    );
  });
  it.each([
    [401, 'OCR_AUTH_ERROR'],
    [429, 'OCR_BUSY'],
    [504, 'OCR_TIMEOUT'],
    [503, 'OCR_UNAVAILABLE'],
  ])('maps OCR HTTP %s to an actionable error', async (status, code) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('', { status: Number(status) }),
    );
    await expect(readDocument(env, input)).rejects.toMatchObject({ code });
  });
  it('fails closed on missing pages or a malformed response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      Response.json({ data: { ...data, pages: [] } }),
    );
    await expect(readDocument(env, input)).rejects.toMatchObject({
      code: 'INVALID_OCR_RESPONSE',
    });
  });
  it('requires explicit OCR configuration', async () => {
    await expect(readDocument({ DB: {} as D1Database }, input)).rejects.toMatchObject({
      code: 'OCR_NOT_CONFIGURED',
    });
  });
});

it('uses the native Gemini provider and sends the original document file instead of OCR text', async () => {
  const { createReportExtractor } = await import('../src/ai/report-extraction/extractor');
  const { standardExtraction } = await import('./report-output-fixture');
  const output = standardExtraction();
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return geminiResponse(output);
  });
  expect(
    await createReportExtractor({
      ...env,
      GOOGLE_GENERATIVE_AI_API_KEY: 'synthetic-only',
    })(input),
  ).toMatchObject(output);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toContain(
    'generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
  );
  const body = JSON.stringify(calls[0].body);
  expect(body).toContain('"inlineData"');
  expect(body).toContain('"mimeType":"application/pdf"');
  expect(body).toContain('"data":"AQI="');
  expect(body).not.toContain('/ocr');
});

it('sends compact numbered page text without duplicate layout data and batches large text documents', async () => {
  const pages = Array.from({ length: 6 }, (_, index) => ({
    page: index + 1,
    text: `Creatinine ${index + 1}.4 mg/dL`,
    nativeText: `duplicate page ${index + 1}`,
    method: 'ocr' as const,
    reliable: false,
    runs: [{ text: `run ${index + 1}`, x: 10, y: 20, fontSize: 12 }],
  }));
  const inspection = {
    strategy: 'ocr' as const,
    warnings: ['OCR can misread characters.'],
    pages,
  };
  const compact = documentText({ ...input, pageCount: 6 }, inspection);
  expect(compact).toContain('Page 1\nCreatinine 1.4 mg/dL');
  expect(compact).not.toContain('duplicate page');
  expect(compact).not.toContain('"runs"');
  expect(compact).not.toContain('fontSize');
  const batches = documentBatches({ ...input, pageCount: 6 }, inspection);
  expect(batches.length).toBeGreaterThan(1);
  expect(new Set(batches.flatMap((batch) => batch.pages))).toEqual(
    new Set([1, 2, 3, 4, 5, 6]),
  );
  expect(batches.every((batch) => batch.text.length < 12000)).toBe(true);
});

it('sends a multi-page original document in one model request rather than OCR batches', async () => {
  const { createReportExtractor } = await import('../src/ai/report-extraction/extractor');
  const { standardExtraction } = await import('./report-output-fixture');
  const calls: string[] = [];
  const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    calls.push(String(url));
    const body = JSON.stringify(JSON.parse(String(init?.body)));
    expect(body).toContain('The attachment contains 6 original document pages');
    return geminiResponse(standardExtraction());
  });
  await createReportExtractor({
    ...env,
    GOOGLE_GENERATIVE_AI_API_KEY: 'synthetic-only',
  })({ ...input, pageCount: 6 });
  expect(calls).toHaveLength(1);
  expect(calls[0]).toContain('generativelanguage.googleapis.com');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('waits for a provider rate-limit window and retries the same extraction batch', async () => {
  const { createReportExtractor } = await import('../src/ai/report-extraction/extractor');
  const { standardExtraction } = await import('./report-output-fixture');
  const output = standardExtraction();
  let modelCalls = 0;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    modelCalls++;
    if (modelCalls === 1)
      return Response.json(
        {
          error: {
            code: 429,
            message: 'rate limit',
            status: 'RESOURCE_EXHAUSTED',
          },
        },
        { status: 429, headers: { 'retry-after': '0' } },
      );
    return geminiResponse(output);
  });
  const extracted = await createReportExtractor({
    ...env,
    GOOGLE_GENERATIVE_AI_API_KEY: 'synthetic-only',
  })(input);
  expect(modelCalls).toBe(2);
  expect(extracted.items[0].numericValue).toBe(1.4);
});

it('restricts credentialed OCR requests to secure or loopback destinations without redirects', async () => {
  const request = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => Response.json({ data }));
  for (const url of [
    'http://internal.example',
    'https://user@internal.example',
    'file:///ocr',
  ]) {
    await expect(
      readDocument({ ...env, OCR_SERVICE_URL: url }, input),
    ).rejects.toMatchObject({ code: 'OCR_UNAVAILABLE' });
  }
  expect(request).not.toHaveBeenCalled();
  await readDocument(env, input);
  expect(request).toHaveBeenCalledWith(
    'http://localhost:8790/ocr',
    expect.objectContaining({ redirect: 'error' }),
  );
});

it('honors an HTTP-date retry window and never starts an already cancelled operation', async () => {
  const { APICallError } = await import('ai');
  const { withRateLimitRetry } = await import('../src/ai/retry');
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
    const job = vi
      .fn()
      .mockRejectedValueOnce(
        new APICallError({
          message: 'retry',
          url: 'https://example.invalid',
          requestBodyValues: {},
          statusCode: 429,
          responseHeaders: { 'Retry-After': 'Tue, 01 Dec 2026 12:00:05 GMT' },
        }),
      )
      .mockResolvedValue('ok');
    const request = withRateLimitRetry(job, input.signal);
    await vi.advanceTimersByTimeAsync(4999);
    expect(job).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(request).resolves.toBe('ok');
    await expect(withRateLimitRetry(job, AbortSignal.abort())).rejects.toThrow();
    expect(job).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});
