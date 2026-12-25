import { describe, it, expect } from 'vitest';
import { applyTestContext } from '../src/services/reports/test-context';
import {
  sanitizeAdvisorySuggestions,
  validateExtraction,
} from '../src/services/reports/validation.service';
import { standardExtraction, standardItem } from './report-output-fixture';
import { reportExtractionSchema } from '../../../packages/shared/src/reports';
const panel = (id: string, specimenType: string, measurementDate = '2026-12-18') => ({
  id,
  name: id,
  specimenType,
  measurementDate,
  sourcePage: 1,
  sourceExcerpt: `${id}: specimen ${specimenType}, collected ${measurementDate}`,
});
describe('test-scoped report context', () => {
  it('inherits a parent specimen across nested panels and preserves its evidence', () => {
    const result = applyTestContext({
      ...standardExtraction([
        { ...standardItem, testId: 'renal', specimenType: null },
        { ...standardItem, testId: 'renal', biomarker: 'Urea', specimenType: null },
        { ...standardItem, testId: 'child', specimenType: null },
      ]),
      tests: [
        {
          ...panel('renal', 'serum'),
          specimenType: null,
          parentTestId: 'chemistry',
          sourcePage: 2,
        },
        { ...panel('child', 'plasma'), parentTestId: 'chemistry' },
        panel('chemistry', 'serum'),
      ],
    });
    expect(result.items.map((item) => item.specimenType)).toEqual([
      'serum',
      'serum',
      'plasma',
    ]);
    expect(result.items[0].testContext).toMatchObject({
      name: 'renal',
      sourcePage: 1,
      sourceExcerpt: panel('chemistry', 'serum').sourceExcerpt,
    });
  });
  it('leaves missing specimens unknown and isolates different collections and unknown parents', () => {
    const result = applyTestContext({
      ...standardExtraction([
        { ...standardItem, testId: 'different', specimenType: null },
        { ...standardItem, testId: 'missing', specimenType: null },
        { ...standardItem, testId: 'unknown-parent', specimenType: null },
      ]),
      tests: [
        panel('parent', 'serum'),
        {
          ...panel('different', 'serum', '2026-12-17'),
          specimenType: null,
          parentTestId: 'parent',
        },
        { ...panel('missing', 'serum'), specimenType: null },
        {
          ...panel('unknown-parent', 'serum'),
          specimenType: null,
          parentTestId: 'absent',
        },
      ],
    });
    expect(result.items.map((item) => item.specimenType)).toEqual([null, null, null]);
  });
  it('rejects circular parent relationships even when no rows link to them', () => {
    expect(() =>
      applyTestContext({
        ...standardExtraction(),
        tests: [
          { ...panel('a', 'serum'), parentTestId: 'b' },
          { ...panel('b', 'serum'), parentTestId: 'a' },
        ],
      }),
    ).toThrow('circular');
  });
  it('inherits only explicitly linked test specimens and collection dates', () => {
    const result = applyTestContext({
      ...standardExtraction([
        { ...standardItem, testId: 'renal', specimenType: null, measurementDate: null },
        {
          ...standardItem,
          biomarker: 'Urea',
          testId: 'renal',
          specimenType: null,
          measurementDate: null,
        },
        {
          ...standardItem,
          biomarker: 'Urine albumin',
          testId: 'urine',
          specimenType: null,
          measurementDate: null,
        },
        { ...standardItem, testId: 'unknown', specimenType: null, measurementDate: null },
      ]),
      tests: [panel('renal', 'serum'), panel('urine', 'urine', '2026-12-17')],
    });
    expect(result.items.map((i) => i.specimenType)).toEqual([
      'serum',
      'serum',
      'urine',
      null,
    ]);
    expect(result.items.map((i) => i.measurementDate)).toEqual([
      '2026-12-18',
      '2026-12-18',
      '2026-12-17',
      null,
    ]);
    expect(result.items[0].rowSpecimenType).toBeNull();
    expect(result.items[0].testContext?.sourceExcerpt).toContain('specimen serum');
    expect(
      validateExtraction(result.items[0], result.items[0], 1).some(
        (w) => w.code === 'AMBIGUOUS_SPECIMEN',
      ),
    ).toBe(false);
  });
  it('keeps explicit row overrides and does not use report-generation dates', () => {
    const result = applyTestContext({
      ...standardExtraction([
        {
          ...standardItem,
          testId: 'renal',
          specimenType: 'plasma',
          measurementDate: '2026-12-16',
        },
        { ...standardItem, testId: 'unknown', specimenType: null, measurementDate: null },
      ]),
      tests: [panel('renal', 'serum')],
    });
    expect(result.items[0]).toMatchObject({
      specimenType: 'plasma',
      measurementDate: '2026-12-16',
    });
    expect(result.items[1]).toMatchObject({ specimenType: null, measurementDate: null });
  });
  it('rejects ambiguous test IDs and ignores model-provided derived context', () => {
    expect(() =>
      applyTestContext({
        ...standardExtraction(),
        tests: [panel('same', 'serum'), panel('same', 'urine')],
      }),
    ).toThrow();
    const result = applyTestContext(
      standardExtraction([
        { ...standardItem, specimenType: null, testContext: panel('invented', 'serum') },
      ]),
    );
    expect(result.items[0].testContext).toBeUndefined();
    expect(result.items[0].specimenType).toBeNull();
  });
  it('allows no reported unit without inventing one', () => {
    const item = {
      ...standardItem,
      biomarker: 'Urine pH',
      rawValue: '6',
      numericValue: 6,
      originalUnit: null,
      specimenType: 'urine',
      sourceExcerpt: 'Urine pH 6',
    };
    const warnings = validateExtraction(item, item, 1);
    expect(warnings).toContainEqual(
      expect.objectContaining({ code: 'NO_UNIT_REPORTED', blocking: false }),
    );
    expect(warnings.some((w) => w.blocking)).toBe(false);
    expect(
      reportExtractionSchema.parse(standardExtraction([item])).items[0].originalUnit,
    ).toBeNull();
  });
  it('keeps supported AI suggestions separate from missing report fields', () => {
    const item = {
      ...standardItem,
      biomarker: 'Creatinine',
      originalUnit: null,
      specimenType: null,
      advisorySuggestions: { unit: 'mg/dL', specimenType: 'serum' as const },
    };
    const sanitized = sanitizeAdvisorySuggestions(item);
    expect(sanitized).toMatchObject({
      originalUnit: null,
      specimenType: null,
      advisorySuggestions: { unit: 'mg/dL', specimenType: 'serum' },
    });
    expect(
      reportExtractionSchema.parse(standardExtraction([sanitized])).items[0],
    ).toMatchObject({
      originalUnit: null,
      specimenType: null,
      advisorySuggestions: { unit: 'mg/dL', specimenType: 'serum' },
    });
  });
  it('drops unsupported, incompatible or already-reported suggestions', () => {
    const item = {
      ...standardItem,
      biomarker: 'Creatinine',
      originalUnit: null,
      specimenType: null,
      advisorySuggestions: { unit: 'mg/mL', specimenType: 'urine' as const },
    };
    expect(sanitizeAdvisorySuggestions(item).advisorySuggestions).toBeUndefined();
    expect(
      sanitizeAdvisorySuggestions({
        ...item,
        originalUnit: 'µmol/L',
        advisorySuggestions: { unit: 'mg/dL', specimenType: 'serum' },
      }).advisorySuggestions,
    ).toEqual({ unit: null, specimenType: 'serum' });
    expect(
      sanitizeAdvisorySuggestions({
        ...item,
        biomarker: 'Urine albumin',
        advisorySuggestions: { unit: null, specimenType: 'serum' },
      }).advisorySuggestions,
    ).toBeUndefined();
  });
});
