import { SearchSelect } from '../../ui/SearchPicker';
import { MedicineAnalytics } from './MedicineAnalytics';
import { useState } from 'react';
import { CalendarDays, ChartColumn, History, Plus, Pill } from 'lucide-react';
import { ViewTabs } from '../../ui/ViewTabs';
import {
  medicationFieldsSchema,
  type MedicalRecord,
} from '../../../../../packages/shared/src/medical';
import type { List } from './client';
import { allPages } from '../../api';
import { MedicationActions } from './MedicationActions';
import { dateKey } from '../../../../../packages/shared/src';
import { useLoad } from './hooks';
import { medicationKeys, MedicineSheet } from './MedicationForm';
import { Loading, Pages } from './MedicalStates';

type DoseSchedule = MedicalRecord & { medication?: { id?: string } };

export function Medications({
  onAskBean,
  timezone,
}: {
  onAskBean: () => void;
  timezone: string;
}) {
  const [analyticsCaption, setAnalyticsCaption] = useState('30-day adherence & patterns');
  const [medicineView, setMedicineView] = useState<'today' | 'history' | 'analytics'>(
    'today',
  );
  const [status, setStatus] = useState('active'),
    [page, setPage] = useState(1),
    [selectedDate, setSelectedDate] = useState(''),
    [version, setVersion] = useState(0),
    [adding, setAdding] = useState(false),
    [editing, setEditing] = useState<MedicalRecord | null>(null);
  const date = selectedDate || dateKey(new Date().toISOString(), timezone);
  const list = useLoad<List<MedicalRecord>>(
      medicineView === 'analytics'
        ? null
        : 'medications?limit=20&page=' + page + (status ? '&status=' + status : ''),
      version,
    ),
    schedule = useLoad<DoseSchedule[]>(
      medicineView === 'today' ? 'medication-schedules?date=' + date : null,
      version,
      allPages<DoseSchedule>,
    );
  const blank = medicationFieldsSchema.parse(
      Object.fromEntries(
        [...medicationKeys, 'sourcePage', 'sourceExcerpt'].map((key) => [key, null]),
      ),
    ),
    saved = () => {
      setVersion((v) => v + 1);
    };
  return (
    <div className="bean-medicines-page">
      <header className="bean-records-heading">
        <h1>Medicines</h1>
        <p>
          {medicineView === 'analytics'
            ? analyticsCaption
            : 'Dose times and daily tracking'}
        </p>
      </header>
      <h2 className="sr-only">Medications</h2>
      <ViewTabs
        label="Medicine view"
        value={medicineView}
        options={[
          ['today', 'Today', CalendarDays],
          ['history', 'History', History],
          ['analytics', 'Analytics', ChartColumn],
        ]}
        onChange={(view) => {
          setMedicineView(view);
          setStatus(view === 'today' ? 'active' : '');
          setPage(1);
        }}
      />
      {medicineView === 'analytics' ? (
        <MedicineAnalytics
          version={version}
          onAskBean={onAskBean}
          timezone={timezone}
          onRangeChange={setAnalyticsCaption}
        />
      ) : (
        <>
          <div className="bean-medicines-section-heading">
            <h2>{medicineView === 'today' ? 'Current medicines' : 'Your medicines'}</h2>
            {medicineView === 'today' ? (
              <button
                className="bean-medical-primary"
                aria-expanded={adding}
                onClick={() => setAdding(true)}
              >
                <Plus size={16} />
                Add medicine
              </button>
            ) : (
              <div className="bean-medicines-history-filter">
                <span className="sr-only">Medication view</span>
                <SearchSelect
                  label="Medication view"
                  value={status}
                  onChange={(value) => {
                    setStatus(value);
                    setPage(1);
                  }}
                  options={[
                    { value: '', label: 'All medication history' },
                    { value: 'ended', label: 'Ended' },
                    { value: 'discontinued', label: 'Explicitly discontinued' },
                  ]}
                />
              </div>
            )}
          </div>
          {adding && (
            <MedicineSheet
              blank={blank}
              onClose={() => setAdding(false)}
              onSaved={saved}
            />
          )}
          {editing && (
            <MedicineSheet
              record={editing}
              blank={blank}
              onClose={() => setEditing(null)}
              onSaved={saved}
            />
          )}
          {medicineView === 'today' && (
            <>
              <details className="bean-dose-date">
                <summary>Schedule settings</summary>
                <label>
                  Schedule date
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setSelectedDate(e.target.value)}
                  />
                </label>
                <p>
                  Times follow your profile time zone ({timezone}). Dose logs use the
                  current time.
                </p>
              </details>
              {selectedDate && <p role="status">Showing dose times for {date}.</p>}
              <Loading state={schedule} />
            </>
          )}
          <Loading state={list} />
          {!list.loading && !list.error && !list.result?.data.length && (
            <div className="bean-medicines-empty">
              <Pill size={30} aria-hidden="true" />
              <h3>
                {status === 'active'
                  ? 'No current medicines yet'
                  : 'No medicines in this view'}
              </h3>
              <p>Add a medicine above or import a reviewed prescription from Records.</p>
            </div>
          )}
          {list.result?.data.map((med) => (
            <MedicationCard
              key={med.id + ':' + med.revision}
              record={med}
              times={
                medicineView === 'history' || schedule.loading || schedule.error
                  ? []
                  : (schedule.result
                      ?.filter(
                        (row) =>
                          row.data.medicationId === med.id ||
                          row.medication?.id === med.id,
                      )
                      .flatMap((row) => row.data.times as string[]) ?? [])
              }
              onSaved={saved}
              onEdit={() => setEditing(med)}
            />
          ))}
          {list.result && (
            <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
          )}
        </>
      )}
    </div>
  );
}

function MedicationCard({
  record,
  times = [],
  onSaved,
  onEdit,
}: {
  record: MedicalRecord;
  times?: string[];
  onSaved: () => void;
  onEdit: () => void;
}) {
  const med = record.data;
  const details = [
    times.join(' · '),
    med.frequency,
    [med.dosageAmount, med.dosageUnit].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="bean-medical-card bean-medicine-card" data-testid="medication-card">
      <div className="bean-medicine-card-heading">
        <span className="bean-medicine-icon">
          <Pill size={20} />
        </span>
        <div>
          <h3>
            {String(med.originalMedicationName)}
            {!!med.strength && (
              <>
                {' '}
                <span className="inline-block">
                  {[med.strength, med.strengthUnit].filter(Boolean).join(' ')}
                </span>
              </>
            )}
          </h3>
          <span className="bean-medical-badge">{String(med.status)}</span>
        </div>
        <button
          type="button"
          className="exact-medicine-edit"
          aria-label={'Edit ' + String(med.originalMedicationName)}
          onClick={onEdit}
        >
          Edit
        </button>
      </div>
      {details && <div className="exact-medicine-meta">{details}</div>}
      <p className="bean-medicine-instructions">
        {String(med.originalInstructions ?? 'Instructions not recorded.')}
      </p>
      {record.prescriptionId && <small>From your reviewed prescription</small>}
      <MedicationActions record={record} onSaved={onSaved} />
    </div>
  );
}
