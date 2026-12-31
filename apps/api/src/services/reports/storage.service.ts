import {
  PDFDocument,
  PDFDict,
  PDFArray,
  PDFStream,
  type PDFObject,
} from '@cantoo/pdf-lib';
import { openReportPdf, extractionPdfBytes } from './pdf-opening';
import { decode } from 'jpeg-js';
import { AppError } from '../../utils/errors';
import { documentModelName, providerLabel, type ModelConfig } from '../../agent/provider';
import type { DocumentJob } from '../documents/jobs';
export type ReportEnvironment = ModelConfig & {
  DB: D1Database;
  REPORTS_BUCKET?: R2Bucket;
  OCR_SERVICE_URL?: string;
  OCR_SERVICE_TOKEN?: string;
  REPORT_MAX_BYTES?: string;
  REPORT_MAX_PAGES?: string;
  REPORT_TIMEOUT_MS?: string;
  REPORT_EXTRACTIONS_PER_MINUTE?: string;
  REPORTS_REAL_DATA_ENABLED?: string;
  DOCUMENT_JOBS?: Queue<DocumentJob>;
  DOCUMENT_JOB_MAX_ATTEMPTS?: string;
};
const bounded = (
  value: string | undefined,
  fallback: number,
  min: number,
  max: number,
) => {
  const n = Number(value);
  return value && Number.isFinite(n)
    ? Math.max(min, Math.min(max, Math.floor(n)))
    : fallback;
};
export function reportConfig(env: ReportEnvironment) {
  return {
    extractionsPerMinute: bounded(env.REPORT_EXTRACTIONS_PER_MINUTE, 5, 1, 20),
    maxBytes: bounded(env.REPORT_MAX_BYTES, 10 * 1024 * 1024, 1024, 20 * 1024 * 1024),
    maxPages: bounded(env.REPORT_MAX_PAGES, 15, 1, 50),
    timeoutMs: bounded(env.REPORT_TIMEOUT_MS, 180000, 1000, 300000),
    realDataEnabled: env.REPORTS_REAL_DATA_ENABLED === 'true',
    jobMaxAttempts: bounded(env.DOCUMENT_JOB_MAX_ATTEMPTS, 3, 1, 5),
    model: documentModelName(env),
    providerLabel: providerLabel(),
  };
}
export function privateBucket(env: ReportEnvironment) {
  if (!env.REPORTS_BUCKET)
    throw new AppError(
      503,
      'STORAGE_NOT_CONFIGURED',
      'Private report storage is not configured.',
    );
  return env.REPORTS_BUCKET;
}
export function safeFilename(name: string) {
  return (
    name
      .split(/[\\/]/)
      .at(-1)!
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .trim()
      .slice(0, 180)
      .replace(/[\uD800-\uDBFF]$/, '') || 'medical-report'
  );
}
const fail = (code: string, message: string): never => {
  throw new AppError(422, code, message);
};
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngStructure(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = 8,
    ended = false;
  if (bytes.length < 33) fail('CORRUPT_FILE', 'The PNG image is incomplete.');
  if (view.getUint32(8) !== 13 || String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR')
    fail('CORRUPT_FILE', 'Invalid PNG image header.');
  const width = view.getUint32(16),
    height = view.getUint32(20);
  if (!width || !height || width * height > 8000000)
    fail('IMAGE_TOO_LARGE', 'Use an image with at most 8 megapixels.');
  while (position + 12 <= bytes.length) {
    const size = view.getUint32(position);
    if (size > bytes.length - position - 12)
      fail('CORRUPT_FILE', 'The PNG image is truncated.');
    const type = String.fromCharCode(...bytes.slice(position + 4, position + 8));
    if (
      crc32(bytes.subarray(position + 4, position + 8 + size)) !==
      view.getUint32(position + 8 + size)
    )
      fail('CORRUPT_FILE', 'The PNG checksum is invalid.');
    position += size + 12;
    if (type === 'acTL')
      fail('UNSUPPORTED_FILE', 'Animated PNG files are not supported.');
    if (type === 'IEND') {
      ended = true;
      break;
    }
  }
  if (!ended || position !== bytes.length)
    fail('CORRUPT_FILE', 'The PNG image is incomplete or contains trailing data.');
}
export async function validateReportFile(
  bytes: Uint8Array,
  declaredMime: string,
  env: ReportEnvironment,
  options: { password?: string; prepareForExtraction?: boolean } = {},
) {
  const config = reportConfig(env);
  if (!bytes.length) throw new AppError(400, 'EMPTY_FILE', 'Choose a nonempty report.');
  if (bytes.length > config.maxBytes)
    throw new AppError(
      413,
      'FILE_TOO_LARGE',
      `Report files must be no larger than ${Math.floor(config.maxBytes / 1024 / 1024)} MB.`,
    );
  const start = String.fromCharCode(...bytes.subarray(0, 8));
  let processingBytes: Uint8Array | undefined;
  let mime: string,
    pageCount = 1;
  if (start.startsWith('%PDF-')) mime = 'application/pdf';
  else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    mime = 'image/jpeg';
  else if (
    bytes.slice(0, 8).every((v, i) => v === [137, 80, 78, 71, 13, 10, 26, 10][i]) &&
    bytes.length >= 8
  )
    mime = 'image/png';
  else
    throw new AppError(
      415,
      'UNSUPPORTED_FILE',
      'Choose a PDF, JPEG or PNG with a valid file signature.',
    );
  if (declaredMime !== mime)
    throw new AppError(
      415,
      'MIME_MISMATCH',
      'The selected file type does not match its contents.',
    );
  try {
    if (mime === 'application/pdf') {
      if (
        !new TextDecoder()
          .decode(bytes.subarray(Math.max(0, bytes.length - 2048)))
          .includes('%%EOF')
      )
        fail('CORRUPT_PDF', 'The PDF is incomplete.');
      const { pdf, encrypted } = await openReportPdf(bytes, options.password);
      pageCount = pdf.getPageCount();
      if (!pageCount) fail('CORRUPT_PDF', 'The PDF has no pages.');
      if (pageCount > config.maxPages)
        throw new AppError(
          413,
          'TOO_MANY_PAGES',
          `Use a report with at most ${config.maxPages} pages.`,
        );
      const forbidden = new Set([
        'JavaScript',
        'JS',
        'Launch',
        'OpenAction',
        'AA',
        'EmbeddedFiles',
        'RichMedia',
        'XFA',
      ]);
      const seen = new Set<PDFObject>();
      function inspect(object: PDFObject) {
        if (seen.has(object)) return;
        seen.add(object);
        if (seen.size > 100000)
          fail('UNPROCESSABLE_PDF', 'The PDF is too complex. Export a simpler report.');
        if (object instanceof PDFStream) inspect(object.dict);
        if (object instanceof PDFDict)
          for (const [key, value] of object.entries()) {
            if (forbidden.has(key.decodeText()))
              fail(
                'ACTIVE_PDF',
                'Interactive or embedded executable PDF content is not supported.',
              );
            inspect(value);
          }
        if (object instanceof PDFArray)
          for (const value of object.asArray()) inspect(value);
      }
      for (const [, object] of pdf.context.enumerateIndirectObjects()) inspect(object);
      // Traverse page objects to force validation of the page tree.
      for (const page of pdf.getPages())
        if (!Number.isFinite(page.getWidth()) || !Number.isFinite(page.getHeight()))
          fail('CORRUPT_PDF', 'Invalid PDF page geometry.');
      if (encrypted && options.prepareForExtraction)
        processingBytes = await extractionPdfBytes(pdf);
    } else if (mime === 'image/jpeg') {
      if (bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9)
        fail('CORRUPT_FILE', 'The JPEG image is incomplete.');
      const image = decode(bytes, {
        useTArray: true,
        tolerantDecoding: false,
        maxResolutionInMP: 8,
        maxMemoryUsageInMB: 64,
      });
      if (!image.width || !image.height)
        fail('CORRUPT_FILE', 'The JPEG image could not be decoded.');
    } else {
      pngStructure(bytes);
      const pdf = await PDFDocument.create();
      await pdf.embedPng(bytes);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      422,
      mime === 'application/pdf' ? 'CORRUPT_PDF' : 'CORRUPT_FILE',
      'The report is damaged or could not be processed. Try exporting a fresh PDF or a clear image.',
    );
  }
  const hash = await crypto.subtle.digest('SHA-256', Uint8Array.from(bytes));
  return {
    mimeType: mime,
    pageCount,
    processingBytes,
    fileHash: Array.from(new Uint8Array(hash))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join(''),
  };
}
