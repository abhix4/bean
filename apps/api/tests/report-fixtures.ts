import { PDFDocument, StandardFonts, rgb, PDFName } from 'pdf-lib';
import { deflateSync } from 'node:zlib';
import { encode } from 'jpeg-js';
export { standardItem, standardExtraction } from './report-output-fixture';
export async function syntheticPdf(
  options: {
    pages?: number;
    lines?: string[];
    encrypted?: boolean;
    active?: boolean;
  } = {},
) {
  const pdf = await PDFDocument.create(),
    font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.setCreationDate(new Date('2026-12-19T00:00:00Z'));
  pdf.setModificationDate(new Date('2026-12-19T00:00:00Z'));
  const lines = options.lines ?? [
    'BEAN SYNTHETIC LABORATORY',
    'DEVELOPMENT FIXTURE - NOT A REAL PATIENT',
    'Report date: 2026-12-19',
    'Specimen collected: 2026-12-18',
    'Specimen: serum',
    'Serum Creatinine 1.4 mg/dL Reference 0.6 - 1.2',
    'eGFR 58 mL/min/1.73m2 Reference >=60',
  ];
  for (let i = 0; i < (options.pages ?? 1); i++) {
    const page = pdf.addPage([595, 842]);
    lines.forEach((line, n) =>
      page.drawText(line, {
        x: 40,
        y: 790 - n * 34,
        font,
        size: n < 2 ? 14 : 12,
        color: rgb(0, 0, 0),
      }),
    );
    page.drawText('Synthetic page ' + (i + 1), { x: 40, y: 50, size: 11, font });
  }
  if (options.encrypted)
    pdf.context.trailerInfo.Encrypt = pdf.context.register(
      pdf.context.obj({ Filter: 'Standard', V: 1, R: 2, Length: 40 }),
    );
  if (options.active)
    pdf.catalog.set(
      PDFName.of('OpenAction'),
      pdf.context.obj({ S: 'JavaScript', JS: 'do not execute' }),
    );
  return pdf.save({ useObjectStreams: false });
}
export function syntheticJpeg() {
  const data = new Uint8Array(32 * 32 * 4);
  data.fill(255);
  return new Uint8Array(
    encode({ data: Buffer.from(data), width: 32, height: 32 }, 80).data,
  );
}
export function tinyPng() {
  function chunk(type: string, data: Uint8Array) {
    const body = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const b of body) {
      crc ^= b;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const size = Buffer.alloc(4),
      checksum = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([size, body, checksum]);
  }
  const header = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(Buffer.from([0, 255, 255, 255]))),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}
