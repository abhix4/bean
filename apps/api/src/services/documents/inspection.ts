import { PDFDocument } from '@cantoo/pdf-lib';
export type DocumentInput = {
  bytes: Uint8Array;
  mimeType: string;
  pageCount: number;
  signal: AbortSignal;
};
export type Inspection = {
  strategy: 'text_with_visual' | 'visual';
  pages: {
    page: number;
    text: string;
    runs: { text: string; x: number; y: number; fontSize: number }[];
    reliable: boolean;
  }[];
  warnings: string[];
};
export async function inspectDocument(input: DocumentInput): Promise<Inspection> {
  if (input.mimeType !== 'application/pdf')
    return {
      strategy: 'visual',
      pages: [],
      warnings: ['Image input requires visual extraction.'],
    };
  try {
    // Bytes have already passed the shared file validator and access checks.
    const pdf = await PDFDocument.load(input.bytes);
    let total = 0;
    const pages = pdf.getPages().map((page, index) => {
      const assets = page.extractContents();
      const runs = assets
        .filter((a) => a.kind === 'text')
        .slice(0, 3000)
        .map((a) => ({
          text: a.getText().slice(0, 2000),
          x: a.x,
          y: a.y,
          fontSize: a.fontSize,
        }));
      let text = runs.map((run) => run.text).join('\n');
      const truncated = total + text.length > 100000;
      text = text.slice(0, Math.max(0, 100000 - total));
      total += text.length;
      const reliable =
        !truncated &&
        assets.length < 3000 &&
        text.trim().length >= 60 &&
        !text.includes('\ufffd') &&
        !assets.some((a) => a.kind === 'image');
      return { page: index + 1, text, runs: truncated ? [] : runs, reliable };
    });
    return {
      strategy: pages.every((p) => p.reliable) ? 'text_with_visual' : 'visual',
      pages,
      warnings: pages.every((p) => p.reliable)
        ? ['Text is supplementary; reading order and completeness are not guaranteed.']
        : ['Incomplete, scanned or complex pages require visual verification.'],
    };
  } catch {
    return {
      strategy: 'visual',
      pages: [],
      warnings: ['Text inspection was unavailable; use visual processing.'],
    };
  }
}
