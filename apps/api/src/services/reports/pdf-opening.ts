import { PDFDocument, PDFDict, PDFName, PDFNumber, PDFParser } from '@cantoo/pdf-lib';
import { AppError } from '../../utils/errors';
const passwordFailure = (error: unknown) =>
  error instanceof Error &&
  ['NEEDS PASSWORD', 'Password incorrect'].includes(error.message);
function pdfError(error: unknown): never {
  // Match the pinned parser's static errors, never return its raw exception.
  const message = error instanceof Error ? error.message : '';
  if (
    [
      'unknown encryption method',
      'unsupported encryption algorithm',
      'Unknown crypto method',
      'Invalid crypt filter name.',
    ].includes(message) ||
    message.startsWith('invalid key length:')
  )
    throw new AppError(
      422,
      'PDF_UNSUPPORTED_ENCRYPTION',
      'This PDF uses an unsupported encryption method.',
    );
  throw new AppError(422, 'CORRUPT_PDF', 'The PDF is damaged or could not be parsed.');
}
export async function openReportPdf(bytes: Uint8Array, password?: string) {
  const load = (secret: string) =>
    PDFDocument.load(bytes, {
      password: secret,
      throwOnInvalidObject: true,
      warnOnInvalidObjects: false,
      updateMetadata: false,
    });
  // Inspect only the unencrypted security dictionary. No content from this
  // structural parse is used as extracted text or passed to the model.
  let encryption;
  try {
    const context = await PDFParser.forBytesWithOptions(
      bytes,
      100,
      true,
      false,
    ).parseDocument();
    encryption = context.lookup(context.trailerInfo.Encrypt);
  } catch (error) {
    return pdfError(error);
  }
  let pdf: PDFDocument;
  try {
    pdf = await load('');
  } catch (error) {
    if (!passwordFailure(error)) return pdfError(error);
    if (password === undefined || password === '')
      throw new AppError(
        422,
        'PDF_PASSWORD_REQUIRED',
        'Enter the PDF opening password to import this report.',
      );
    try {
      pdf = await load(password);
    } catch (retryError) {
      if (passwordFailure(retryError))
        throw new AppError(
          422,
          'PDF_PASSWORD_INCORRECT',
          'The PDF password is incorrect. Please try again.',
        );
      return pdfError(retryError);
    }
  }
  if (encryption) {
    if (!(encryption instanceof PDFDict)) return pdfError(null);
    // ISO PDF permissions bit 5 allows copying/extracting text and graphics.
    // Accessibility-only permission is not consent for general AI processing.
    const permissions = encryption.get(PDFName.of('P'));
    if (!(permissions instanceof PDFNumber) || !Number.isInteger(permissions.asNumber()))
      return pdfError(null);
    if ((permissions.asNumber() & 16) === 0)
      throw new AppError(
        403,
        'PDF_EXTRACTION_RESTRICTED',
        'This PDF does not permit content extraction. Request a copy that permits extraction from its issuer.',
      );
  }
  return { pdf, encrypted: !!encryption };
}
export async function extractionPdfBytes(pdf: PDFDocument) {
  // The caller has authenticated and checked extraction permissions. Serialize
  // an ephemeral processing copy; the encrypted R2 original is never replaced.
  return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}
