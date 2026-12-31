import type { Context } from 'hono';
import { z } from 'zod';
import { AppError, diagnostic } from './errors';
export function handleError(error: Error, c: Context) {
  if (error instanceof z.ZodError)
    return c.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check the request values.',
          details: error.issues.slice(0, 20).map(({ code, path, message }) => ({
            code,
            path,
            message: code === 'unrecognized_keys' ? 'Unexpected field.' : message,
          })),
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
  const uploadStage = c.get('knowledgeUploadStage') as string | undefined;
  console.error(
    JSON.stringify({
      event: 'request_failed',
      referenceId,
      ...diagnostic(error),
      route: c.req.routePath,
      ...(uploadStage ? { stage: uploadStage } : {}),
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
