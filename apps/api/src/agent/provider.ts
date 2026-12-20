import { createGoogleGenerativeAI } from '@ai-sdk/google';
import type { LanguageModel } from 'ai';
export type ModelConfig = {
  GOOGLE_GENERATIVE_AI_API_KEY?: string;
  GEMINI_MODEL?: string;
};
export function model(key: string, name = 'gemini-3.5-flash-lite'): LanguageModel {
  return createGoogleGenerativeAI({ apiKey: key })(name);
}
export function configuredModel(config: ModelConfig): LanguageModel {
  if (!config.GOOGLE_GENERATIVE_AI_API_KEY) throw new Error('MODEL_NOT_CONFIGURED');
  return model(config.GOOGLE_GENERATIVE_AI_API_KEY, config.GEMINI_MODEL);
}
