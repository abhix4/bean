import { generateObject, type LanguageModel } from 'ai';
import {
  reportExtractionSchema,
  type ExtractedReport,
} from '../../../../../packages/shared/src/reports';
import { configuredModel, documentProviderOptions } from '../../agent/provider';
import { reportPrompt } from './prompt';
import { withRateLimitRetry } from '../retry';
import { type ReportEnvironment } from '../../services/reports/storage.service';
import { originalDocumentContent } from '../document-content';
import { labUnits } from '../../../../../packages/shared/src';
export type ReportExtractor = (input: {
  bytes: Uint8Array;
  mimeType: string;
  signal: AbortSignal;
  pageCount: number;
  onStage?: (stage: 'inspect' | 'model') => void;
}) => Promise<ExtractedReport>;
export function createReportExtractor(
  env: ReportEnvironment,
  override?: LanguageModel,
): ReportExtractor {
  return async ({ bytes, mimeType, signal, pageCount, onStage }) => {
    const selected = override ?? configuredModel(env, true);
    onStage?.('model');
    const result = await withRateLimitRetry(
      () =>
        generateObject({
          model: selected,
          schema: reportExtractionSchema,
          schemaName: 'MedicalReportExtraction',
          system: reportPrompt,
          messages: [
            {
              role: 'user',
              content: originalDocumentContent(
                { bytes, mimeType, pageCount },
                `Extract all printed laboratory information from this original medical report. Supported units by recognized biomarker for optional advisory suggestions only: ${JSON.stringify(labUnits)}. Keep suggestions separate from transcribed fields.`,
              ),
            },
          ],
          abortSignal: signal,
          maxRetries: 0,
          maxOutputTokens: 32000,
          providerOptions: documentProviderOptions(),
        }),
      signal,
    );
    return reportExtractionSchema.parse(result.object);
  };
}
