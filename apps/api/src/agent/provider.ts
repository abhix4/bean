import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';
import { AppError } from '../utils/errors';
export type ModelConfig = {
  GOOGLE_GENERATIVE_AI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GEMINI_REPORT_MODEL?: string;
  AI_GATEWAY_URL?: string;
  AI_GATEWAY_TOKEN?: string;
};
export function providerLabel() {
  return 'Gemini';
}
export function hasModelCredentials(config: ModelConfig) {
  return !!config.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
}
export function documentModelName(config: ModelConfig) {
  return config.GEMINI_REPORT_MODEL || 'gemini-3.5-flash-lite';
}
function geminiGateway(value?: string) {
  const root = value?.trim();
  if (!root) return;
  const invalid = new AppError(
    503,
    'INVALID_AI_GATEWAY',
    'Configure AI_GATEWAY_URL with a secure gateway base URL.',
  );
  let url: URL;
  try {
    url = new URL(root);
  } catch {
    throw invalid;
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    root.includes('?') ||
    root.includes('#')
  )
    throw invalid;
  const base = url.href.replace(/\/+$/, '');
  return {
    baseURL: base.endsWith('/v1beta') ? base : `${base}/v1beta`,
    directGoogle: /(?:^|\.)googleapis\.com\.?$/i.test(url.hostname),
  };
}
export function configuredModel(config: ModelConfig, documents = false): LanguageModel {
  if (!hasModelCredentials(config))
    throw new AppError(
      503,
      'MODEL_NOT_CONFIGURED',
      'Add GOOGLE_GENERATIVE_AI_API_KEY to the server configuration to enable the companion and document extraction.',
    );
  const gateway = geminiGateway(config.AI_GATEWAY_URL);
  const gatewayToken = config.AI_GATEWAY_TOKEN?.trim();
  return createGoogleGenerativeAI({
    apiKey: config.GOOGLE_GENERATIVE_AI_API_KEY!.trim(),
    // Never follow a redirect carrying patient content or provider credentials.
    fetch: (url, init) => fetch(url, { ...init, redirect: 'error' }),
    ...(gateway ? { baseURL: gateway.baseURL } : {}),
    ...(gateway && !gateway.directGoogle && gatewayToken
      ? { headers: { 'cf-aig-authorization': `Bearer ${gatewayToken}` } }
      : {}),
  })(
    documents
      ? documentModelName(config)
      : config.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  );
}
export function documentProviderOptions() {
  return { google: { thinkingConfig: { thinkingLevel: 'low' } } };
}
