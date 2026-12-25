// Reproducible synthetic native PDFs; no downloaded medical books or clinical benchmark claims.
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { performance } from 'node:perf_hooks';
import { LocalKnowledge } from './local.ts';
const require = createRequire(resolve('apps/api/package.json'));
const { PDFDocument, StandardFonts } = require('pdf-lib');
const { values } = parseArgs({
  options: {
    state: { type: 'string', default: '/tmp/bean-knowledge-benchmark' },
    python: { type: 'string' },
    'batch-pages': { type: 'string', default: '5' },
    pages: { type: 'string', default: '20,50,100' },
  },
});
const root = resolve(values.state!);
mkdirSync(root, { recursive: true });
const local = new LocalKnowledge(root);
const disk = (path: string): number =>
  statSync(path).isDirectory()
    ? readdirSync(path).reduce((n, name) => n + disk(join(path, name)), 0)
    : statSync(path).size;
const results: unknown[] = [];
try {
  for (const count of values.pages!.split(',').map(Number)) {
    if (![20, 50, 100].includes(count))
      throw new Error('Benchmark 20, 50 and 100 pages before larger sources.');
    const pdf = await PDFDocument.create(),
      font = await pdf.embedFont(StandardFonts.Helvetica);
    for (let p = 1; p <= count; p++) {
      const page = pdf.addPage([612, 792]);
      page.drawText(`Synthetic document - section ${p}`, {
        x: 45,
        y: 740,
        size: 18,
        font,
      });
      const lines = [
        'Development fixture only. This is not medical evidence or patient data.',
        `Page ${p}: Example laboratory labels and printed units are retained.`,
        'Column A: synthetic specimen. Column B: 2.5 mg/dL.',
        'Keep the original numerical value and its qualifying context together.',
        'A continuation paragraph tests extraction order and page attribution.',
        'The document is licensed CC0 for software tests and benchmarks.',
      ];
      lines.forEach((text, i) =>
        page.drawText(text, { x: 45, y: 680 - i * 32, size: 11, font }),
      );
    }
    const file = join(root, `synthetic-${count}.pdf`);
    writeFileSync(file, await pdf.save());
    const started = performance.now();
    const job = await local.create(
      file,
      {
        title: `Synthetic ${count}-page benchmark`,
        publisher: 'Bean development fixtures',
        sourceType: 'patient_education',
        sourceUrl: `https://example.org/bean-benchmark-${count}`,
        license: 'CC0 synthetic development fixture; not medical evidence',
        licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
        rightsConfirmed: true,
        containsPatientData: false,
        version: 'v1',
        topics: [],
      },
      {
        python:
          values.python ||
          process.env.BEAN_KNOWLEDGE_PYTHON ||
          resolve('services/document-parser/.venv/bin/python'),
        batchPages: Number(values['batch-pages']),
        maxPages: 100,
        offline: true,
      },
    );
    await local.resume(job.id);
    const elapsed = (performance.now() - started) / 1000,
      progress = local.progress(job.id),
      before = local.batches(job.id).map((b) => b.attempts),
      resumeStarted = performance.now();
    await local.resume(job.id);
    const result = {
      pages: count,
      jobId: job.id,
      source: 'synthetic-native-pdf-not-clinical-evaluation',
      localOnly: true,
      elapsedSeconds: elapsed,
      peakParserRssKiB: Math.max(
        ...local
          .batches(job.id)
          .map((b) => JSON.parse(b.metrics || '{}').peakRssKiB || 0),
      ),
      artifactDiskBytes: disk(join(root, 'jobs', job.id)),
      sourceBytes: statSync(file).size,
      chunks: progress.chunks,
      extractionBatches: progress.totalBatches,
      resumedWithoutRepeatedBatches:
        JSON.stringify(before) ===
        JSON.stringify(local.batches(job.id).map((b) => b.attempts)),
      resumeSeconds: (performance.now() - resumeStarted) / 1000,
      estimatedCloudUsage: progress.estimatedCloudUsage,
      cloudMeasurements: null,
      embeddingSeconds: null,
      indexingSeconds: null,
      note: 'Cloud and embedding timings are unmeasured. Estimates are not bills.',
    };
    results.push(result);
    writeFileSync(join(root, 'results.json'), JSON.stringify(results, null, 2));
    console.log(JSON.stringify(result));
  }
} finally {
  local.close();
}
