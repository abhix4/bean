import { z } from 'zod';
import { AppError, diagnostic } from './errors';

/** Label a failed operation without logging payloads, SQL values or raw exceptions. */
export async function operation<T>(
  code: string,
  message: string,
  action: () => Promise<T>,
): Promise<T> {
  try {
    return await action();
  } catch (error) {
    if (
      error instanceof AppError ||
      error instanceof z.ZodError ||
      error instanceof SyntaxError
    )
      throw error;
    const referenceId = crypto.randomUUID();
    console.error(
      JSON.stringify({
        event: 'operation_failed',
        code,
        referenceId,
        ...diagnostic(error),
      }),
    );
    throw new AppError(503, code, message, referenceId);
  }
}
