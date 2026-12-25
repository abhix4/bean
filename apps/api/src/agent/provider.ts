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
export function configuredModel(config: ModelConfig, documents = false): LanguageModel {
  if (!hasModelCredentials(config))
    throw new AppError(
      503,
      'MODEL_NOT_CONFIGURED',
      'Add GOOGLE_GENERATIVE_AI_API_KEY to the server configuration to enable the companion and document extraction.',
    );
  const gatewayRoot = config.AI_GATEWAY_URL?.trim().replace(/\/$/, '');
  const gatewayUrl = gatewayRoot
    ? gatewayRoot.endsWith('/v1beta')
      ? gatewayRoot
      : `${gatewayRoot}/v1beta`
    : undefined;
  const gatewayToken = config.AI_GATEWAY_TOKEN?.trim();
  return createGoogleGenerativeAI({
    apiKey: config.GOOGLE_GENERATIVE_AI_API_KEY!.trim(),
    ...(gatewayUrl ? { baseURL: gatewayUrl } : {}),
    ...(gatewayToken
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
