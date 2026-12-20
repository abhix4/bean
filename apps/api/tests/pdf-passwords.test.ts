import { describe, it, expect } from 'vitest';
import { PDFDocument } from '@cantoo/pdf-lib';
import {
  PDFDocument as OriginalParser,
  PDFArray,
  PDFRawStream,
  decodePDFRawStream,
} from 'pdf-lib';
import {
  validateReportFile,
  type ReportEnvironment,
} from '../src/services/reports/storage.service';
import { passwordPdf } from './pdf-password-fixture';
const env = {} as ReportEnvironment;
describe('Authenticated PDF ingestion', () => {
  it('opens an unencrypted report normally', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    expect(
      await validateReportFile(await pdf.save(), 'application/pdf', env),
    ).toMatchObject({ pageCount: 1 });
  });
  it('opens an owner-protected report using the empty user password', async () => {
    const bytes = await passwordPdf();
    const result = await validateReportFile(bytes, 'application/pdf', env, {
      prepareForExtraction: true,
    });
    expect(result.pageCount).toBe(1);
    expect(result.processingBytes).toBeDefined();
    const copy = await OriginalParser.load(result.processingBytes!);
    expect(copy.isEncrypted).toBe(false);
    const contents = copy.getPage(0).node.Contents();
    const stream =
      contents instanceof PDFArray ? copy.context.lookup(contents.get(0)) : contents;
    expect(stream).toBeInstanceOf(PDFRawStream);
    const text = new TextDecoder().decode(
      decodePDFRawStream(stream as PDFRawStream).decode(),
    );
    expect(text).toContain(Buffer.from('SYNTHETIC REPORT').toString('hex').toUpperCase());
    // The original is still encrypted and is the only file intended for R2.
    await expect(OriginalParser.load(bytes)).rejects.toThrow();
  });
  it('requests a password only when the empty password cannot authenticate', async () => {
    await expect(
      validateReportFile(await passwordPdf('synthetic-user'), 'application/pdf', env),
    ).rejects.toMatchObject({ code: 'PDF_PASSWORD_REQUIRED' });
  });
  it('opens with the supplied correct password, keeping it out of results', async () => {
    const result = await validateReportFile(
      await passwordPdf('synthetic-user'),
      'application/pdf',
      env,
      { password: 'synthetic-user', prepareForExtraction: true },
    );
    expect(await OriginalParser.load(result.processingBytes!)).toBeDefined();
    expect(JSON.stringify({ ...result, processingBytes: undefined })).not.toContain(
      'synthetic-user',
    );
  });
  it('distinguishes an incorrect password', async () => {
    await expect(
      validateReportFile(await passwordPdf('synthetic-user'), 'application/pdf', env, {
        password: 'incorrect',
      }),
    ).rejects.toMatchObject({ code: 'PDF_PASSWORD_INCORRECT' });
  });
  it('honors extraction restrictions even when authentication succeeds', async () => {
    await expect(
      validateReportFile(await passwordPdf('', false), 'application/pdf', env),
    ).rejects.toMatchObject({ status: 403, code: 'PDF_EXTRACTION_RESTRICTED' });
  });
  it('distinguishes unsupported encryption from corruption', async () => {
    await expect(
      validateReportFile(await passwordPdf('', true, true), 'application/pdf', env),
    ).rejects.toMatchObject({ code: 'PDF_UNSUPPORTED_ENCRYPTION' });
    await expect(
      validateReportFile(
        new TextEncoder().encode('%PDF-1.7 broken %%EOF'),
        'application/pdf',
        env,
      ),
    ).rejects.toMatchObject({ code: 'CORRUPT_PDF' });
  });
});
