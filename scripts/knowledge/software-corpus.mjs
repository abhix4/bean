// Authorized synthetic software fixture; never a medical retrieval benchmark.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(resolve('apps/api/package.json'));
const { PDFDocument, StandardFonts } = require('pdf-lib');
const root = resolve(process.argv[2] || '/tmp/bean-chunking-software-corpus');
mkdirSync(root, { recursive: true });
const pdf = await PDFDocument.create(),
  font = await pdf.embedFont(StandardFonts.Helvetica);
const paragraphs = [
  [
    'Blue widgets operate only below 30 degrees.',
    'A blue widget is intended for shaded storage.',
    'The blue label identifies the cool-storage group.',
    'Always keep the blue label attached to its container.',
  ],
  [
    'Red widgets require dry storage. Never place them in water.',
    'A red label identifies the dry-storage group.',
    'Inspect the outer packaging before moving red widgets.',
    'The packaging has a separate space for the inspection date.',
  ],
];
for (let p = 0; p < 2; p++) {
  const page = pdf.addPage([612, 792]);
  page.drawText(`Synthetic software fixture section ${p + 1}`, {
    x: 40,
    y: 740,
    font,
    size: 18,
  });
  paragraphs[p].forEach((text, i) =>
    page.drawText(text, { x: 40, y: 680 - i * 90, font, size: 11 }),
  );
}
const bytes = await pdf.save();
writeFileSync(join(root, 'software.pdf'), bytes);
const metadata = {
  title: 'Synthetic widget manual — software verification only',
  publisher: 'Bean development fixtures',
  sourceType: 'patient_education',
  sourceUrl: 'https://example.org/bean-software-fixture',
  license: 'CC0 synthetic software fixture, not medical evidence',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  rightsConfirmed: true,
  containsPatientData: false,
  version: 'software-v1',
  topics: [],
};
const corpus = {
  version: 'synthetic-software-only-v1',
  reviewStatus: 'developer-reviewed-not-clinical',
  sources: [
    {
      id: 'software',
      file: 'software.pdf',
      sha256: createHash('sha256').update(bytes).digest('hex'),
      metadata,
    },
  ],
  passages: [
    {
      id: 'blue',
      source: 'software',
      page: 1,
      quote: paragraphs[0][0],
      qualifier: 'only below 30 degrees',
    },
    {
      id: 'red',
      source: 'software',
      page: 2,
      quote: paragraphs[1][0],
      qualifier: 'Never place them in water',
    },
  ],
  questions: [
    {
      id: 'dev-blue',
      split: 'development',
      query: 'What temperature condition applies to blue widgets?',
      relevant: [{ passageId: 'blue', relevance: 1 }],
    },
    {
      id: 'held-red',
      split: 'held-out',
      query: 'May red widgets be placed in water?',
      relevant: [{ passageId: 'red', relevance: 1 }],
    },
  ],
};
writeFileSync(join(root, 'corpus.json'), JSON.stringify(corpus, null, 2));
console.log(join(root, 'corpus.json'));
