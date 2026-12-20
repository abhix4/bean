import type { ExtractedReport } from '../../../../../packages/shared/src/reports';
import { AppError } from '../../utils/errors';
// Resolve explicit document-local relationships, never infer from biomarker names.
export function applyTestContext(result: ExtractedReport): ExtractedReport {
  const tests = new Map((result.tests ?? []).map((test) => [test.id, test]));
  if (tests.size !== (result.tests ?? []).length)
    throw new AppError(
      422,
      'INVALID_EXTRACTION',
      'The extracted test identifiers are ambiguous. Retry extraction.',
    );
  const resolved = new Map<string, NonNullable<ExtractedReport['tests']>[number]>();
  const resolve = (
    id: string,
    visiting = new Set<string>(),
  ): NonNullable<ExtractedReport['tests']>[number] | undefined => {
    if (visiting.has(id))
      throw new AppError(
        422,
        'INVALID_EXTRACTION',
        'The extracted test hierarchy is circular. Retry extraction.',
      );
    if (resolved.has(id)) return resolved.get(id);
    const test = tests.get(id);
    if (!test) return undefined;
    visiting.add(id);
    const parent = test.parentTestId ? resolve(test.parentTestId, visiting) : undefined;
    visiting.delete(id);
    // A separately collected panel must not inherit another collection's specimen.
    const sameCollection =
      !test.measurementDate?.trim() ||
      !parent?.measurementDate?.trim() ||
      test.measurementDate === parent.measurementDate;
    const inheritSpecimen =
      !test.specimenType?.trim() && sameCollection && !!parent?.specimenType?.trim();
    const context = {
      ...test,
      specimenType: inheritSpecimen ? parent!.specimenType : test.specimenType,
      measurementDate: test.measurementDate?.trim()
        ? test.measurementDate
        : (parent?.measurementDate ?? null),
      // Show the evidence that actually supports an inherited specimen.
      sourcePage: inheritSpecimen ? parent!.sourcePage : test.sourcePage,
      sourceExcerpt: inheritSpecimen ? parent!.sourceExcerpt : test.sourceExcerpt,
    };
    resolved.set(id, context);
    return context;
  };
  for (const id of tests.keys()) resolve(id);
  return {
    ...result,
    items: result.items.map((item) => {
      const { testContext: _context, rowSpecimenType: _specimen, ...row } = item;
      void _context;
      void _specimen;
      const context = row.testId ? resolved.get(row.testId) : undefined;
      if (!context) return row;
      return {
        ...row,
        testContext: context,
        rowSpecimenType: row.specimenType,
        specimenType: row.specimenType?.trim() ? row.specimenType : context.specimenType,
        measurementDate: row.measurementDate?.trim()
          ? row.measurementDate
          : context.measurementDate,
      };
    }),
  };
}
