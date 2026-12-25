import type { Context } from 'hono';
import { z } from 'zod';
import { AppError } from './errors';
export function handleError(error: Error, c: Context) {
  if (error instanceof z.ZodError)
    return c.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check the request values.',
          details: error.issues,
        },
      },
      400,
    );
  if (error instanceof AppError)
    return c.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.referenceId ? { referenceId: error.referenceId } : {}),
        },
      },
      error.status,
    );
  if (error instanceof SyntaxError)
    return c.json(
      { error: { code: 'INVALID_JSON', message: 'Provide valid JSON.' } },
      400,
    );
  return c.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'The request could not be completed. Please retry.',
      },
    },
    500,
  );
}
