import type { ReportRow } from '../../repositories/reports.repository';
import { AppError } from '../../utils/errors';
import {
  privateBucket,
  reportConfig,
  validateReportFile,
  type ReportEnvironment,
} from './storage.service';

export function requireAllowedData(dataClass: string, env: ReportEnvironment) {
  if (dataClass !== 'synthetic' && !reportConfig(env).realDataEnabled)
    throw new AppError(
      403,
      'SYNTHETIC_ONLY',
      'This prototype accepts synthetic reports only. Real-patient processing requires privacy review and explicit server configuration.',
    );
}

export async function extractionInput(
  report: ReportRow,
  env: ReportEnvironment,
  signal: AbortSignal,
  password: string | undefined,
  validating: () => void,
) {
  // A queued job can run after the policy or size limit has changed.
  requireAllowedData(report.dataClass, env);
  signal.throwIfAborted();
  const object = await privateBucket(env).get(report.objectKey);
  if (
    !object ||
    object.size !== report.sizeBytes ||
    object.size > reportConfig(env).maxBytes
  )
    throw new AppError(
      422,
      'FILE_CHANGED',
      'The stored report is missing or changed. Upload a fresh copy.',
    );
  const bytes = new Uint8Array(await object.arrayBuffer());
  signal.throwIfAborted();
  validating();
  const checked = await validateReportFile(bytes, report.mimeType, env, {
    password,
    prepareForExtraction: true,
  });
  if (checked.fileHash !== report.fileHash)
    throw new AppError(
      422,
      'FILE_CHANGED',
      'The stored report does not match its upload.',
    );
  signal.throwIfAborted();
  return {
    bytes: checked.processingBytes ?? bytes,
    mimeType: report.mimeType,
    pageCount: report.pageCount,
    signal,
  };
}

export async function untilAborted<T>(job: Promise<T>, signal: AbortSignal) {
  let listener: () => void;
  const interrupted = new Promise<never>((_, reject) => {
    listener = () => reject(signal.reason ?? new Error('ABORTED'));
    if (signal.aborted) listener();
    else signal.addEventListener('abort', listener, { once: true });
  });
  try {
    const result = await Promise.race([job, interrupted]);
    signal.throwIfAborted();
    return result;
  } finally {
    signal.removeEventListener('abort', listener!);
  }
}
