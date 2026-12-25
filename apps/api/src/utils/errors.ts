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
