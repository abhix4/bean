export class AppError extends Error {
  constructor(
    public status: 400 | 403 | 404 | 409 | 413 | 415 | 422 | 429 | 503 | 504,
    public code: string,
    message: string,
    public referenceId?: string,
  ) {
    super(message);
  }
}
export const notFound = () => new AppError(404, 'NOT_FOUND', 'Record not found');

/** Return only trusted fields for structured logs. Error messages, causes and
 * stack text can contain request bodies, SQL parameters or provider keys. */
export function diagnostic(error: unknown) {
  const type =
    error instanceof TypeError
      ? 'TypeError'
      : error instanceof RangeError
        ? 'RangeError'
        : error instanceof ReferenceError
          ? 'ReferenceError'
          : 'Error';
  return { type };
}
