import { SearchSelect } from '../../ui/SearchPicker';
import { MedicineAnalytics } from './MedicineAnalytics';
import { useRef, useState } from 'react';
import { Plus, Pill } from 'lucide-react';
import {
  medicationFieldsSchema,
  type MedicalRecord,
} from '../../../../../packages/shared/src/medical';
import { data, post, type List } from './client';
import { useLoad, useAction } from './hooks';
import { medicationKeys, MedicineSheet } from './MedicationForm';
import { Loading, Pages } from './MedicalStates';

export function Medications({
  onChanged,
  onAskBean,
  timezone,
}: {
  onChanged: () => void;
  onAskBean: () => void;
  timezone: string;
}) {
  const [analyticsCaption, setAnalyticsCaption] = useState('30-day adherence & patterns');
  const [medicineView, setMedicineView] = useState<'today' | 'history' | 'analytics'>(
    'today',
  );
  const [status, setStatus] = useState('active'),
    [page, setPage] = useState(1),
    [date] = useState(new Date().toLocaleDateString('en-CA')),
    [version, setVersion] = useState(0),
    [adding, setAdding] = useState(false),
    [editing, setEditing] = useState<MedicalRecord | null>(null);
  const list = useLoad<List<MedicalRecord>>(
      'medications?limit=20&page=' + page + (status ? '&status=' + status : ''),
      version,
    ),
    schedule = useLoad<
      List<MedicalRecord & { medication: Record<string, unknown> }> & { date: string }
    >('medication-schedules?date=' + date, version);
  const blank = medicationFieldsSchema.parse(
      Object.fromEntries(
        [...medicationKeys, 'sourcePage', 'sourceExcerpt'].map((key) => [key, null]),
      ),
    ),
    saved = () => {
      setVersion((v) => v + 1);
      onChanged();
    };
  return (
    <div className="bean-medicines-page">
      <header className="bean-records-heading">
        <h1>Medicines</h1>
        <p>
          {medicineView === 'analytics'
            ? analyticsCaption
            : 'Your medicines, dose times, and daily tracking.'}
        </p>
      </header>
      <h2 className="sr-only">Medications</h2>
      <div className="stitch-view-tabs" role="tablist" aria-label="Medicine view">
        {(['today', 'history', 'analytics'] as const).map((view) => (
          <button
            key={view}
            role="tab"
            aria-selected={medicineView === view}
            onClick={() => {
              setMedicineView(view);
              setStatus(view === 'today' ? 'active' : '');
              setPage(1);
            }}
          >
            {view === 'today' ? 'Today' : view === 'history' ? 'History' : 'Analytics'}
          </button>
        ))}
      </div>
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
            <h2>{medicineView === 'today' ? 'Today' : 'Your medicines'}</h2>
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
                schedule.result?.data
                  .filter(
                    (row) =>
                      row.data.medicationId === med.id || row.medication.id === med.id,
                  )
                  .flatMap((row) => row.data.times as string[]) ?? []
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
  const action = useAction(onSaved),
    key = useRef(crypto.randomUUID());
  const med = record.data;
  return (
    <div className="bean-medical-card bean-medicine-card" data-testid="medication-card">
      <div className="bean-medicine-card-heading">
        <span className="bean-medicine-icon">
          <Pill size={20} />
        </span>
        <div>
          <h3>
            {String(med.originalMedicationName)}
            {med.strength
              ? ' ' + [med.strength, med.strengthUnit].filter(Boolean).join(' ')
              : ''}
          </h3>
          {Boolean(med.strength || med.strengthUnit) && (
            <span className="bean-medicine-strength">
              {[med.strength, med.strengthUnit].filter(Boolean).join(' ')}
            </span>
          )}
        </div>
        <button
          type="button"
          className="exact-medicine-edit"
          aria-label={'Edit ' + String(med.originalMedicationName)}
          onClick={onEdit}
        >
          Edit
        </button>
        <span className="bean-medical-badge">{String(med.status)}</span>
      </div>
      {(times.length > 0 ||
        Boolean(med.dosageAmount || med.dosageUnit || med.frequency)) && (
        <div className="exact-medicine-meta">
          <span>{times.length ? times.join(' · ') : '—'}</span>
          <i aria-hidden="true">·</i>
          <span>{String(med.frequency ?? '—')}</span>
          <i aria-hidden="true">·</i>
          <span>
            {[med.dosageAmount, med.dosageUnit].filter(Boolean).join(' ') || '—'}
          </span>
        </div>
      )}
      <p className="bean-medicine-instructions">
        {String(med.originalInstructions ?? 'Instructions not recorded.')}
      </p>
      {record.prescriptionId && <small>From your reviewed prescription</small>}
      {med.status === 'active' && (
        <div className="exact-dose-actions">
          {(['taken', 'skipped'] as const).map((status) => (
            <button
              key={status}
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await data('medication-logs', {
                    ...post({
                      medicationId: record.id,
                      status,
                      occurredAt: new Date().toISOString(),
                      scheduledFor: null,
                      notes: '',
                      sideEffects: '',
                    }),
                    headers: { 'Idempotency-Key': key.current },
                  });
                  key.current = crypto.randomUUID();
                }, 'Dose log saved.')
              }
            >
              {status === 'taken' ? 'Mark taken' : 'Skip'}
            </button>
          ))}
        </div>
      )}
      {action.feedback}
    </div>
  );
}
