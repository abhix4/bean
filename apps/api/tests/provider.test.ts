import { generateText } from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configuredModel } from '../src/agent/provider';

const config = {
  GOOGLE_GENERATIVE_AI_API_KEY: 'synthetic-only',
  AI_GATEWAY_TOKEN: 'gateway-only',
};

afterEach(() => vi.restoreAllMocks());

describe('Gemini gateway boundary', () => {
  it.each([
    'unparseable',
    'http://remote.example/gateway',
    'https://user:password@example.com',
    'https://example.com/?token=private',
    'https://example.com/#fragment',
  ])('rejects unsafe gateway configuration before sending any requests (%s)', (url) => {
    const send = vi.spyOn(globalThis, 'fetch');
    expect(() => configuredModel({ ...config, AI_GATEWAY_URL: url })).toThrowError(
      expect.objectContaining({ code: 'INVALID_AI_GATEWAY', status: 503 }),
    );
    expect(send).not.toHaveBeenCalled();
  });
  it.each([
    [undefined, null],
    ['https://generativelanguage.googleapis.com/v1beta/', null],
    ['http://127.0.0.1:8790/gateway', 'Bearer gateway-only'],
    [
      'https://gateway.ai.cloudflare.com/v1/acct/gw/google-ai-studio',
      'Bearer gateway-only',
    ],
  ] as const)(
    'scopes the gateway credential and disables redirects for %s',
    async (url, token) => {
      const send = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        Response.json({
          candidates: [
            {
              content: { role: 'model', parts: [{ text: 'Synthetic' }] },
              finishReason: 'STOP',
            },
          ],
          usageMetadata: {
            promptTokenCount: 1,
            candidatesTokenCount: 1,
            totalTokenCount: 2,
          },
        }),
      );
      await generateText({
        model: configuredModel({ ...config, AI_GATEWAY_URL: url }),
        prompt: 'fixture',
      });
      expect(send).toHaveBeenCalledTimes(1);
      const [, init] = send.mock.calls[0];
      expect(init?.redirect).toBe('error');
      expect(new Headers(init?.headers).get('cf-aig-authorization')).toBe(token);
    },
  );
});
