import { ApiError } from '../../api';
export { data as request, ApiError as ReportRequestError } from '../../api';

export const needsPassword = (e: unknown) =>
  e instanceof ApiError &&
  ['PDF_PASSWORD_REQUIRED', 'PDF_PASSWORD_INCORRECT'].includes(e.code || '');
