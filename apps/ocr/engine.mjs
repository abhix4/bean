import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { createCanvas, DOMMatrix, ImageData, Path2D, loadImage } from '@napi-rs/canvas';
import { createWorker } from 'tesseract.js';

// PDF.js expects these canvas globals when rendering in Node.
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
const require = createRequire(import.meta.url);
const languagePath = join(
  dirname(require.resolve('@tesseract.js-data/eng/package.json')),
  '4.0.0',
);
const pdfAssets = dirname(require.resolve('pdfjs-dist/package.json'));
const maxPixels = 8_000_000;
function fail(code) {
  throw Object.assign(new Error(code), { code });
}
function textPage(items, height) {
  const runs = items
    .filter((item) => 'str' in item && item.str.trim())
    .map((item) => ({
      text: item.str,
      x: item.transform[4],
      y: height - item.transform[5],
      fontSize: Math.abs(item.height),
    }));
  const lines = [];
  for (const run of [...runs].sort((a, b) =>
    Math.abs(a.y - b.y) < 2 ? a.x - b.x : a.y - b.y,
  )) {
    const line = lines.at(-1);
    if (line && Math.abs(line.y - run.y) < 2) line.text += '\t' + run.text;
    else lines.push({ y: run.y, text: run.text });
  }
  return { text: lines.map((line) => line.text).join('\n'), runs };
}
export async function extractDocument(bytes, mimeType, { maxPages = 15 } = {}) {
  let ocr, pdf, loading;
  const pages = [];
  let characters = 0;
  async function recognize(image) {
    ocr ??= await createWorker('eng', 1, {
      langPath: languagePath,
      cacheMethod: 'none',
      logger: () => {},
    });
    const { data } = await ocr.recognize(image, {}, { text: true, blocks: true });
    const lines = (data.blocks ?? [])
      .flatMap((block) => block.paragraphs ?? [])
      .flatMap((paragraph) => paragraph.lines ?? []);
    return {
      text: data.text.trim(),
      runs: lines.map((line) => ({
        text: line.text.trim(),
        x: line.bbox.x0,
        y: line.bbox.y0,
        fontSize: line.bbox.y1 - line.bbox.y0,
      })),
    };
  }
  function add(page) {
    characters += page.text.length + (page.nativeText?.length ?? 0);
    if (characters > 100000 || page.runs.length > 3000) fail('OCR_TEXT_LIMIT');
    pages.push(page);
  }
  try {
    if (mimeType === 'application/pdf') {
      const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
      loading = getDocument({
        data: Uint8Array.from(bytes),
        isEvalSupported: false,
        useSystemFonts: true,
        standardFontDataUrl: join(pdfAssets, 'standard_fonts') + '/',
        cMapUrl: join(pdfAssets, 'cmaps') + '/',
        cMapPacked: true,
        wasmUrl: join(pdfAssets, 'wasm') + '/',
        maxImageSize: maxPixels,
      });
      pdf = await loading.promise;
      if (!pdf.numPages || pdf.numPages > maxPages) fail('OCR_PAGE_LIMIT');
      for (let index = 1; index <= pdf.numPages; index++) {
        const page = await pdf.getPage(index);
        const base = page.getViewport({ scale: 1 });
        const native = textPage((await page.getTextContent()).items, base.height);
        const operators = await page.getOperatorList();
        const images = operators.fnArray.some((op) =>
          [
            OPS.paintImageXObject,
            OPS.paintInlineImageXObject,
            OPS.paintImageMaskXObject,
          ].includes(op),
        );
        if (
          !images &&
          native.text.trim().length >= 40 &&
          !native.text.includes('\ufffd')
        ) {
          add({ page: index, ...native, method: 'embedded_text', reliable: true });
        } else {
          // Render at up to 216 dpi, bounded by an 8 MP canvas per page.
          const scale = Math.min(3, Math.sqrt(maxPixels / (base.width * base.height)));
          const viewport = page.getViewport({ scale });
          const canvas = createCanvas(
            Math.floor(viewport.width),
            Math.floor(viewport.height),
          );
          try {
            await page.render({
              canvas,
              canvasContext: canvas.getContext('2d'),
              viewport,
            }).promise;
            const result = await recognize(await canvas.encode('png'));
            add({
              page: index,
              ...result,
              ...(native.text ? { nativeText: native.text } : {}),
              method: 'ocr',
              reliable: false,
            });
          } finally {
            canvas.width = 1;
            canvas.height = 1;
          }
        }
        page.cleanup();
      }
    } else if (mimeType === 'image/png' || mimeType === 'image/jpeg') {
      const image = await loadImage(Buffer.from(bytes));
      if (!image.width || !image.height || image.width * image.height > maxPixels)
        fail('OCR_IMAGE_LIMIT');
      add({
        page: 1,
        ...(await recognize(Buffer.from(bytes))),
        method: 'ocr',
        reliable: false,
      });
    } else fail('OCR_UNSUPPORTED_TYPE');
    if (!pages.some((page) => page.text.trim())) fail('OCR_UNREADABLE');
    const methods = new Set(pages.map((page) => page.method));
    return {
      strategy: methods.size > 1 ? 'mixed' : pages[0].method,
      pages,
      warnings: methods.has('ocr')
        ? [
            'OCR can misread characters and table columns. Verify extracted values, units and dates against the original.',
          ]
        : [],
    };
  } finally {
    await ocr?.terminate();
    await loading?.destroy();
  }
}
