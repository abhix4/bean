import { PDFDocument, PDFName, PDFNumber, PDFDict, StandardFonts } from '@cantoo/pdf-lib';
export async function passwordPdf(password = '', copying = true, unsupported = false) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage().drawText('SYNTHETIC REPORT: Creatinine 1.4 mg/dL', { font });
  pdf.encrypt({
    userPassword: password,
    ownerPassword: 'synthetic-owner-only',
    permissions: { copying },
    algorithm: 'AES-256',
  });
  if (unsupported) {
    const encryption = pdf.context.lookup(pdf.context.trailerInfo.Encrypt);
    if (encryption instanceof PDFDict) encryption.set(PDFName.of('V'), PDFNumber.of(99));
  }
  return pdf.save({ useObjectStreams: false });
}
