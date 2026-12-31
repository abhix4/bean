import { PageLoader } from '../ui/PageLoader';
import { lazy, Suspense } from 'react';
import { paths } from './navigation';
const ReportsSection = lazy(() =>
  import('../features/reports/ReportsSection').then(({ ReportsSection }) => ({
    default: ReportsSection,
  })),
);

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
    <Suspense fallback={<PageLoader label="Loading medicines" />}>
      <MedicalSection {...props} view="medications" />
    </Suspense>
  );
}

export function DocumentsTab({
  search,
  navigate,
  ...props
}: MedicalPageProps & { search: string; navigate: (path: string) => void }) {
  const requested = new URLSearchParams(search).get('view');
  const view =
    requested === 'prescriptions' || requested === 'care' || requested === 'timeline'
      ? requested
      : 'documents';

  return (
    <Suspense fallback={<PageLoader label="Loading documents" />}>
      {view === 'documents' ? (
        <details className="my-3">
          <summary className="cursor-pointer py-2 font-medium">More records</summary>
          <div className="stitch-filter-pills">
            <button onClick={() => navigate(paths.reports)}>Reports</button>
            <button onClick={() => navigate(paths.documents + '?view=prescriptions')}>
              Prescriptions
            </button>
            <button onClick={() => navigate(paths.documents + '?view=care')}>
              Tests &amp; visits
            </button>
            <button onClick={() => navigate(paths.documents + '?view=timeline')}>
              Timeline
            </button>
          </div>
        </details>
      ) : (
        <button className="bean-medical-back" onClick={() => navigate(paths.documents)}>
          Back to documents
        </button>
      )}
      <MedicalSection key={view} {...props} view={view} />
    </Suspense>
  );
}

export function ReportsPage({
  onBack,
  search,
  onReportChange,
  onChanged,
  onLabRecord,
}: {
  onBack: () => void;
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
      <Suspense fallback={<PageLoader label="Loading reports" />}>
        <ReportsSection
          reportId={validReportId ? reportId : null}
          onReportChange={onReportChange}
          onRecordsChanged={onChanged}
          onLabRecord={onLabRecord}
        />
      </Suspense>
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
