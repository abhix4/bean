import { useState } from 'react';
import { PrescriptionReview } from './PrescriptionReview';
import { Documents } from './Documents';
import { Prescriptions } from './Prescriptions';
import { Medications } from './Medications';
import { Care } from './Care';
import { Timeline } from './Timeline';

export type MedicalView =
  'documents' | 'prescriptions' | 'medications' | 'timeline' | 'care';

export function MedicalSection({
  view,
  onOpenLabs,
  onChanged,
  onAskBean,
  timezone,
}: {
  timezone: string;
  onAskBean: () => void;
  view: MedicalView;
  onOpenLabs: (id: string) => void;
  onChanged: () => void;
}) {
  const [prescriptionId, setPrescriptionId] = useState<string | null>(null);
  return (
    <div className="bean-medical" key={view}>
      {prescriptionId ? (
        <PrescriptionReview
          id={prescriptionId}
          back={() => setPrescriptionId(null)}
          onChanged={onChanged}
        />
      ) : view === 'documents' ? (
        <Documents onPrescription={setPrescriptionId} onOpenLabs={onOpenLabs} />
      ) : view === 'prescriptions' ? (
        <Prescriptions onOpen={setPrescriptionId} />
      ) : view === 'medications' ? (
        <Medications onChanged={onChanged} onAskBean={onAskBean} timezone={timezone} />
      ) : view === 'care' ? (
        <Care />
      ) : (
        <Timeline />
      )}
    </div>
  );
}
