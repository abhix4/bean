import type {
  ExtractedMeasurement,
  ExtractedReport,
} from '../../../packages/shared/src/reports';
export const standardItem: ExtractedMeasurement = {
  biomarker: 'Creatinine',
  originalMarkerName: 'Serum Creatinine',
  rawValue: '1.4',
  numericValue: 1.4,
  originalUnit: 'mg/dL',
  referenceRange: '0.6 - 1.2',
  measurementDate: '2026-12-18',
  specimenType: 'serum',
  sourcePage: 1,
  sourceExcerpt: 'Serum Creatinine 1.4 mg/dL Reference 0.6 - 1.2',
};
export const standardExtraction = (
  items: ExtractedMeasurement[] = [{ ...standardItem }],
): ExtractedReport => ({
  laboratoryName: 'Bean Synthetic Laboratory',
  reportDate: '2026-12-19',
  specimenCollectionDate: '2026-12-18',
  unreadable: false,
  documentWarnings: [],
  items,
});
