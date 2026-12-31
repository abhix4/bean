import type { HonoRequest } from 'hono';
import { z } from 'zod';
import { documentTypeSchema } from '../../../../packages/shared/src/medical';
import type { ReportRow } from '../repositories/reports.repository';
import { AppError } from '../utils/errors';

export async function parseUpload(
  req: HonoRequest,
  maxBytes: number,
  kind: 'report' | 'document',
) {
  if (!req.header('Content-Type')?.toLowerCase().startsWith('multipart/form-data;'))
    throw new AppError(415, 'INVALID_UPLOAD_TYPE', 'Use multipart/form-data.');
  const invalid = new AppError(
    400,
    'INVALID_UPLOAD',
    'Provide one file and its classification.',
  );
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw invalid;
  }
  const allowed = new Set(['file', 'dataClass', 'password']);
  if (kind === 'document') allowed.add('documentType');
  for (const key of form.keys()) if (!allowed.delete(key)) throw invalid;
  const file = form.get('file');
  if (!(file instanceof File))
    throw new AppError(400, 'FILE_REQUIRED', 'Choose a medical document.');
  if (file.size > maxBytes)
    throw new AppError(413, 'FILE_TOO_LARGE', 'This document exceeds the upload limit.');
  return {
    file,
    dataClass: z.enum(['synthetic', 'real']).parse(form.get('dataClass')),
    documentType: documentTypeSchema.parse(form.get('documentType') ?? 'unknown'),
    password: z
      .string()
      .max(1024)
      .optional()
      .parse(form.get('password') ?? undefined),
  };
}

export function originalFile({
  report,
  object,
}: {
  report: ReportRow;
  object: R2ObjectBody;
}) {
  const filename = encodeURIComponent(
    new TextDecoder().decode(new TextEncoder().encode(report.originalFilename)),
  ).replace(/['()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase());
  return new Response(object.body, {
    headers: {
      'Content-Type': report.mimeType,
      'Content-Length': String(object.size),
      'Content-Disposition': "attachment; filename*=UTF-8''" + filename,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}
