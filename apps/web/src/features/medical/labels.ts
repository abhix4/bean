import { type DocumentType } from '../../../../../packages/shared/src/medical';

export const label = (value: string) =>
  value.replaceAll('_', ' ').replace(/^./, (v) => v.toUpperCase());

export const documentLabel = (value: DocumentType) =>
  ({
    laboratory_report: 'Lab report',
    prescription: 'Prescription',
    biopsy_report: 'Biopsy report',
    consultation_note: 'Doctor’s note',
    discharge_summary: 'Discharge summary',
    other: 'Other document',
    unknown: 'Not sure — identify it for me',
  })[value];
