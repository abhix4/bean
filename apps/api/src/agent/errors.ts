import { APICallError } from 'ai';
import { z } from 'zod';
import { AppError } from '../utils/errors';
import { ClarificationNeeded } from './context';
import type { AgentToolResult } from '../../../../packages/shared/src/agent';
export function toolError(error: unknown): AgentToolResult {
  if (error instanceof ClarificationNeeded)
    return {
      kind: 'clarification',
      code: 'CLARIFICATION_REQUIRED',
      message: error.message,
    };
  if (error instanceof z.ZodError)
    return {
      kind: 'clarification',
      code: 'INVALID_MEASUREMENT',
      message: 'Please confirm the measurement values and original units.',
    };
  if (error instanceof AppError)
    return { kind: 'error', code: error.code, message: error.message };
  return {
    kind: 'error',
    code: 'TOOL_FAILED',
    message:
      'The record could not be accessed or saved. No success is confirmed. Please retry.',
  };
}
export function providerError(error: unknown) {
  if (APICallError.isInstance(error) && error.statusCode === 429)
    return 'The companion is busy. Please retry shortly; any saved entries will not be duplicated.';
  if (
    error instanceof Error &&
    (error.name === 'AbortError' || error.name === 'TimeoutError')
  )
    return 'The response was stopped or timed out. Check the recorded entries before retrying.';
  return 'The companion could not finish. You can safely retry this turn or use Records.';
}
