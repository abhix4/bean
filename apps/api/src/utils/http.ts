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
  const referenceId = crypto.randomUUID();
  const type = [
    'Error',
    'TypeError',
    'RangeError',
    'ReferenceError',
    'ZodError',
    '$ZodError',
  ].includes(error.name)
    ? error.name
    : 'Error';
  const uploadStage = c.get('knowledgeUploadStage') as string | undefined;
  const frame = error.stack
    ?.split('\n')
    .slice(1)
    .map((line) => line.match(/\(([^()\s]+:\d+:\d+)\)/)?.[1])
    .find(Boolean);
  console.error(
    JSON.stringify({
      event: 'request_failed',
      referenceId,
      type,
      route: c.req.routePath,
      ...(uploadStage ? { stage: uploadStage } : {}),
      ...(frame ? { frame } : {}),
    }),
  );
  return c.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'The request could not be completed. Please retry.',
        referenceId,
        ...(uploadStage ? { stage: uploadStage } : {}),
      },
    },
    500,
  );
}
