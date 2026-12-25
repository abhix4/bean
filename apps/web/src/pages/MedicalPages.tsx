import { lazy, Suspense } from 'react';
import { ReportsSection } from '../features/reports/ReportsSection';

const MedicalSection = lazy(() =>
  import('../features/medical/MedicalSection').then((module) => ({
    default: module.MedicalSection,
  })),
);

type MedicalPageProps = {
  timezone: string;
  onAskBean: () => void;
  onChanged: () => void;
  onOpenLabs: (id: string) => void;
};

export function MedicinesPage(props: MedicalPageProps) {
  return (
    <Suspense fallback={<p role="status">Loading medicines…</p>}>
      <MedicalSection {...props} view="medications" />
    </Suspense>
  );
}

type RecordsSubpageProps = { onBack: () => void };

export function DocumentsPage({
  onBack,
  ...props
}: MedicalPageProps & RecordsSubpageProps) {
  return (
    <div className="exact-records">
      <RecordsHeading
        title="Documents"
        description="Your reports, prescriptions & notes"
        onBack={onBack}
      />
      <Suspense fallback={<p role="status">Loading medical records…</p>}>
        <MedicalSection {...props} view="documents" />
      </Suspense>
    </div>
  );
}

export function ReportsPage({
  onBack,
  search,
  onReportChange,
  onChanged,
  onLabRecord,
}: RecordsSubpageProps & {
  search: string;
  onReportChange: (id: string | null) => void;
  onChanged: () => void;
  onLabRecord: (id: string, reportDate?: string | null) => void;
}) {
  const reportId = new URLSearchParams(search).get('report');
  const validReportId =
    reportId && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(reportId);
  return (
    <div className="exact-records">
      <RecordsHeading
        title="Lab reports"
        description="Original reports & reviewed results"
        onBack={onBack}
      />
      <ReportsSection
        reportId={validReportId ? reportId : null}
        onReportChange={onReportChange}
        onRecordsChanged={onChanged}
        onLabRecord={onLabRecord}
      />
    </div>
  );
}

function RecordsHeading({
  title,
  description,
  onBack,
}: {
  title: string;
  description: string;
  onBack: () => void;
}) {
  return (
    <>
      <header className="bean-records-heading">
        <h1>{title}</h1>
        <p>{description}</p>
        <button className="stitch-header-action" onClick={onBack}>
          Back
        </button>
      </header>
      <div className="bean-records-navigation" />
    </>
  );
}
