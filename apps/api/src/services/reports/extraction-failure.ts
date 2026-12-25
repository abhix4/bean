import { APICallError, NoObjectGeneratedError } from 'ai';
import { z } from 'zod';
import { AppError } from '../../utils/errors';

export class RetryableExtractionFailure extends Error {
  constructor(public failure: AppError) {
    super(failure.message);
    this.name = 'RetryableExtractionFailure';
  }
}
const RETRYABLE_FAILURES = new Set([
  'MODEL_RATE_LIMIT',
  'MODEL_TIMEOUT',
  'MODEL_UNAVAILABLE',
  'MODEL_CONNECTION_FAILED',
  'EXTRACTION_TIMEOUT',
  'EXTRACTION_SAVE_FAILED',
  'EXTRACTION_FAILED',
]);
export function isRetryableExtractionFailure(failure: AppError) {
  return RETRYABLE_FAILURES.has(failure.code);
}
export type ExtractionStage =
  | 'read_file'
  | 'validate_file'
  | 'inspect'
  | 'ocr'
  | 'model'
  | 'validate_output'
  | 'save_draft';
export function extractionFailure(
  error: unknown,
  aborted: boolean,
  stage: ExtractionStage,
  interruption?: 'timeout' | 'cancelled',
): AppError {
  if (aborted && interruption === 'timeout')
    return new AppError(
      504,
      'EXTRACTION_TIMEOUT',
      'Document reading exceeded the processing time limit. Retry extraction; you do not need to upload the document again.',
    );
  if (aborted)
    return new AppError(
      504,
      'EXTRACTION_INTERRUPTED',
      'Document reading was interrupted before it finished. Retry extraction; you do not need to upload it again.',
    );
  if (error instanceof AppError) return error;
  if (APICallError.isInstance(error)) {
    const status = error.statusCode;
    if (status === 429)
      return new AppError(
        429,
        'MODEL_RATE_LIMIT',
        'The AI extraction service is busy or has reached its usage limit. Please retry later.',
      );
    if (status === 401 || status === 403)
      return new AppError(
        503,
        'MODEL_AUTH_ERROR',
        'Document reading is unavailable because of a service access problem. Please contact support.',
      );
    if (status === 404)
      return new AppError(
        503,
        'MODEL_NOT_FOUND',
        'The configured extraction model is unavailable. Please contact support.',
      );
    if (status === 408 || status === 504)
      return new AppError(
        504,
        'MODEL_TIMEOUT',
        'The AI extraction service took too long to respond. Please retry extraction.',
      );
    if (status !== undefined && status >= 500)
      return new AppError(
        503,
        'MODEL_UNAVAILABLE',
        'The AI extraction service is temporarily unavailable. Retry shortly; you do not need to upload the document again.',
      );
    if (status === undefined)
      return new AppError(
        503,
        'MODEL_CONNECTION_FAILED',
        'The server could not connect to the AI extraction service. Please retry shortly.',
      );
    return new AppError(
      503,
      'MODEL_REQUEST_REJECTED',
      'The AI extraction service could not accept this request. Please contact support if retrying does not help.',
    );
  }
  if (error instanceof z.ZodError || NoObjectGeneratedError.isInstance(error))
    return new AppError(
      422,
      'INVALID_EXTRACTION',
      'The AI response was incomplete or did not match the required format. Retry extraction; no new health records were confirmed.',
    );
  if (stage === 'model' && error instanceof Error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError')
      return new AppError(
        504,
        'MODEL_TIMEOUT',
        'The AI extraction service took too long to respond. Please retry extraction.',
      );
    if (
      error instanceof TypeError &&
      /fetch|network|connection|socket/i.test(error.message)
    )
      return new AppError(
        503,
        'MODEL_CONNECTION_FAILED',
        'The server could not connect to the AI extraction service. Please retry shortly.',
      );
  }
  if (stage === 'save_draft')
    return new AppError(
      503,
      'EXTRACTION_SAVE_FAILED',
      'The extracted draft could not be saved. Please retry extraction; no new health records were confirmed.',
    );
  return new AppError(
    503,
    'EXTRACTION_FAILED',
    'An unexpected error stopped document reading. Please retry or contact support with the diagnostic reference.',
  );
}

export function logExtractionFailure(
  error: unknown,
  failure: AppError,
  operation: 'laboratory' | 'classification' | 'prescription',
  stage: ExtractionStage,
) {
  const referenceId = crypto.randomUUID();
  // Allowlisted metadata only. Never log the exception, provider response, prompts,
  // credentials, document content, filenames or account/document identifiers.
  console.error(
    JSON.stringify({
      event: 'document_processing_failed',
      referenceId,
      operation,
      stage,
      code: failure.code,
      ...(APICallError.isInstance(error) && typeof error.statusCode === 'number'
        ? { providerStatus: error.statusCode }
        : {}),
    }),
  );
  return referenceId;
}
