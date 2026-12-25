import { z } from 'zod';
import { AppError } from './errors';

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
    const type =
      error instanceof TypeError
        ? 'TypeError'
        : error instanceof RangeError
          ? 'RangeError'
          : 'Error';
    // Stack frames locate code; never include the first line, message, cause or inputs.
    const frame =
      error instanceof Error
        ? error.stack
            ?.split('\n')
            .slice(1)
            .map((line) => line.match(/\(([^()\s]+:\d+:\d+)\)/)?.[1])
            .find(Boolean)
        : undefined;
    console.error(
      JSON.stringify({
        event: 'operation_failed',
        code,
        referenceId,
        type,
        ...(frame ? { frame } : {}),
      }),
    );
    throw new AppError(503, code, message, referenceId);
  }
}
