import { hasModelCredentials } from '../src/agent/provider';
// Opt-in: only the checked-in, generated synthetic corpus is sent to the selected provider.
import { applyTestContext } from '../src/services/reports/test-context';
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import {
  createReportExtractor,
  type ReportExtractor,
} from '../src/ai/report-extraction/extractor';
import type { ExtractedMeasurement } from '../../../packages/shared/src/reports';
import {
  reportConfig,
  type ReportEnvironment,
} from '../src/services/reports/storage.service';
type Fixture = {
  file: string;
  mimeType: string;
  pages: number;
  expected: ExtractedMeasurement[];
};
const directory = 'apps/api/tests/fixtures/reports/';
const fixtures = JSON.parse(
  readFileSync(directory + 'expected.json', 'utf8'),
) as Fixture[];
const fieldNames = [
  'biomarker',
  'numericValue',
  'originalUnit',
  'measurementDate',
  'specimenType',
] as const;
type Score = { correct: number; total: number };
type Evaluation = {
  file: string;
  fields: Record<string, Score>;
  fabricated: number;
  missed: number;
  error?: string;
};
const results: Evaluation[] = [];
let extractor: ReportExtractor;
let configuredModel = '';
const clean = (v: unknown) =>
  typeof v === 'string' ? v.toLowerCase().replace(/\s+/g, ' ').trim() : v;
describe.skipIf(process.env.BEAN_LIVE_REPORT_EVAL !== '1')(
  'LIVE synthetic report semantic accuracy',
  () => {
    beforeAll(() => {
      const vars: Record<string, string> = {};
      if (existsSync('apps/api/.dev.vars'))
        for (const line of readFileSync('apps/api/.dev.vars', 'utf8').split('\n')) {
          const match = line.match(/^([A-Z_]+)=(.*)$/);
          if (match) vars[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '');
        }
      const env: ReportEnvironment = {
        DB: {} as D1Database,
        GOOGLE_GENERATIVE_AI_API_KEY:
          process.env.GOOGLE_GENERATIVE_AI_API_KEY || vars.GOOGLE_GENERATIVE_AI_API_KEY,
        GEMINI_REPORT_MODEL: process.env.GEMINI_REPORT_MODEL || vars.GEMINI_REPORT_MODEL,
        OCR_SERVICE_URL: process.env.OCR_SERVICE_URL || vars.OCR_SERVICE_URL,
        OCR_SERVICE_TOKEN: process.env.OCR_SERVICE_TOKEN || vars.OCR_SERVICE_TOKEN,
      };
      if (!hasModelCredentials(env))
        throw Error(
          'A key for the selected document provider is required. Only synthetic fixtures are used.',
        );
      configuredModel = reportConfig(env).model;
      extractor = createReportExtractor(env);
    });
    afterAll(() => {
      const totals: Record<string, Score> = {};
      for (const result of results)
        for (const [field, score] of Object.entries(result.fields)) {
          totals[field] ??= { correct: 0, total: 0 };
          totals[field].correct += score.correct;
          totals[field].total += score.total;
        }
      const summary = {
        timestamp: new Date().toISOString(),
        model: configuredModel,
        corpus: 'synthetic-only',
        cases: results,
        totals,
        failures: results.filter((r) => r.error).length,
        fabricated: results.reduce((n, r) => n + r.fabricated, 0),
        missed: results.reduce((n, r) => n + r.missed, 0),
      };
      writeFileSync(
        '/tmp/bean-report-evaluation.json',
        JSON.stringify(summary, null, 2) + '\n',
      );
      console.log(
        'Synthetic report evaluation summary:',
        JSON.stringify({
          model: configuredModel,
          totals,
          failures: summary.failures,
          fabricated: summary.fabricated,
          missed: summary.missed,
        }),
      );
    });
    for (const fixture of fixtures)
      it(
        fixture.file,
        async () => {
          // Pace calls, keep provider errors out of logs (SDK error objects can contain inputs).
          if (results.length) await new Promise((resolve) => setTimeout(resolve, 8000));
          const fields: Record<string, Score> = Object.fromEntries(
            [...fieldNames, 'sourceEvidence', 'missingFields'].map((k) => [
              k,
              { correct: 0, total: 0 },
            ]),
          );
          const evaluation: Evaluation = {
            file: fixture.file,
            fields,
            fabricated: 0,
            missed: 0,
          };
          results.push(evaluation);
          let actual;
          try {
            actual = applyTestContext(
              await extractor({
                bytes: new Uint8Array(readFileSync(directory + fixture.file)),
                mimeType: fixture.mimeType,
                pageCount: fixture.pages,
                signal: AbortSignal.timeout(180000),
              }),
            );
          } catch {
            evaluation.error = 'PROVIDER_OR_STRUCTURED_OUTPUT_FAILURE';
            throw Error(
              'Synthetic extraction failed; provider details and document data were suppressed.',
            );
          }
          const unmatched = new Set(actual.items.map((_, i) => i));
          for (const expected of fixture.expected) {
            const index =
              [...unmatched].find(
                (i) =>
                  clean(actual.items[i].originalMarkerName) ===
                    clean(expected.originalMarkerName) &&
                  clean(actual.items[i].rawValue) === clean(expected.rawValue),
              ) ??
              [...unmatched].find(
                (i) =>
                  clean(actual.items[i].biomarker) === clean(expected.biomarker) &&
                  clean(actual.items[i].rawValue) === clean(expected.rawValue),
              );
            const found = index === undefined ? undefined : actual.items[index];
            if (index !== undefined) unmatched.delete(index);
            else evaluation.missed++;
            for (const field of fieldNames) {
              fields[field].total++;
              if (found && clean(found[field]) === clean(expected[field]))
                fields[field].correct++;
            }
            fields.sourceEvidence.total++;
            if (
              found &&
              found.sourcePage === expected.sourcePage &&
              !!found.sourceExcerpt &&
              found.sourceExcerpt.includes(expected.rawValue!)
            )
              fields.sourceEvidence.correct++;
            for (const field of fieldNames.filter((k) => expected[k] === null)) {
              fields.missingFields.total++;
              if (found?.[field] === null) fields.missingFields.correct++;
            }
          }
          evaluation.fabricated = unmatched.size;
          const failed = Object.entries(fields)
            .filter(([, s]) => s.correct !== s.total)
            .map(([f]) => f);
          if (failed.length || evaluation.fabricated || evaluation.missed)
            evaluation.error = 'SEMANTIC_MISMATCH';
          expect({
            failed,
            fabricated: evaluation.fabricated,
            missed: evaluation.missed,
          }).toEqual({ failed: [], fabricated: 0, missed: 0 });
        },
        210000,
      );
  },
);
