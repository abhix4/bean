import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ChevronRight,
  Droplet,
  FlaskConical,
  Heart,
  HeartPulse,
  Plus,
  Wind,
} from 'lucide-react';
import {
  dateKey,
  kinds,
  type HealthRecord,
  type Kind,
  type Profile,
} from '../../../../../packages/shared/src';
import { request } from '../medical/client';
import { BeanMascot } from '../../ui/BeanMascot';

type Schedule = {
  id: string;
  medication: { originalMedicationName?: string };
  data: { times?: string[]; timezone?: string };
};
const quickActions = [
  { kind: 'urine', label: 'Log urination', icon: Wind },
  { kind: 'blood-pressure', label: 'Log blood pressure', icon: Heart },
  { kind: 'labs', label: 'Add lab result', icon: FlaskConical },
  { kind: 'logs', label: 'Log event', icon: HeartPulse },
] as const;

export function HomeScreen({
  profile,
  rows,
  loading,
  onLog,
  onRecords,
  onMedicines,
  onBean,
}: {
  profile: Profile;
  rows: Record<Kind, HealthRecord[]>;
  loading: boolean;
  onLog: (kind: Kind) => void;
  onRecords: (kind?: Kind, marker?: string) => void;
  onMedicines: () => void;
  onBean: () => void;
}) {
  const today = dateKey(new Date().toISOString(), profile.timezone);
  const daily = (kind: Kind) =>
    rows[kind].filter((r) => dateKey(r.measuredAt, profile.timezone) === today);
  const fluids = daily('fluids'),
    urine = daily('urine'),
    logs = daily('logs');
  const water = fluids.reduce((sum, r) => sum + (r.amountMl || 0), 0);
  const target = profile.prescribedFluidTargetMl;
  const percentage = target ? Math.round((water / target) * 100) : null;
  const bp = rows['blood-pressure'][0];
  const lab = rows.labs.find((r) => r.marker === 'Creatinine') || rows.labs[0];
  const labCards = profile.dailyLabMarkers?.map((marker) => ({
    marker,
    reading: rows.labs.find((row) => row.marker?.toLowerCase() === marker.toLowerCase()),
  }));
  const knownOutput = urine.filter((r) => r.volumeMl != null);
  const recent = kinds
    .flatMap((kind) => rows[kind].map((row) => ({ ...row, kind })))
    .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))
    .slice(0, 4);
  const [schedule, setSchedule] = useState<Schedule[]>([]),
    [scheduleState, setScheduleState] = useState('loading');
  useEffect(() => {
    let active = true;
    setScheduleState('loading');
    if (loading)
      return () => {
        active = false;
      };
    void request<{ data: Schedule[] }>('medication-schedules?date=' + today)
      .then((result) => {
        if (active) {
          setSchedule(result.data);
          setScheduleState('ready');
        }
      })
      .catch(() => {
        if (active) setScheduleState('error');
      });
    return () => {
      active = false;
    };
  }, [today, loading]);
  const clock = (date: string) =>
    new Date(date).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: profile.timezone,
    });
  const value = (record: HealthRecord) =>
    record.description ||
    (record.amountMl != null
      ? record.amountMl + ' mL · ' + (record.fluidType || 'Fluid')
      : record.systolic != null
        ? record.systolic + '/' + record.diastolic + ' mmHg'
        : record.marker
          ? record.marker + ' · ' + record.value + ' ' + (record.unit || '')
          : record.volumeMl != null
            ? record.volumeMl + ' mL · Urination'
            : 'Urination recorded');
  return (
    <div className="stitch-home">
      <header className="stitch-page-heading stitch-today-heading">
        <div className="stitch-today-brand">
          <span className="stitch-mascot-disc">
            <BeanMascot size={30} />
          </span>
          <div>
            <h1>Today</h1>
            <p>
              {new Date().toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                timeZone: profile.timezone,
              })}{' '}
              · {profile.name.split(' ')[0]}
            </p>
          </div>
        </div>
        <button
          className="stitch-primary-pill"
          aria-label="Log a measurement"
          onClick={() => onLog('fluids')}
        >
          <Plus size={16} /> Log
        </button>
      </header>
      {loading && <p role="status">Gathering your day…</p>}
      <section className="stitch-fluid-card" aria-labelledby="stitch-fluid-title">
        <div className="stitch-fluid-top">
          <div>
            <h2 id="stitch-fluid-title">Fluid intake</h2>
            <div className="stitch-fluid-value">
              <strong>{fluids.length ? water.toLocaleString() : '—'}</strong>
              <span>{target ? '/ ' + target.toLocaleString() + ' mL' : 'mL'}</span>
            </div>
            <p>
              {target ? 'Saved target' : 'No daily target set'}
              {fluids.length ? ' · Last ' + clock(fluids[0].measuredAt) : ''}
            </p>
          </div>
          <div
            className="stitch-fluid-ring"
            role={percentage === null ? undefined : 'progressbar'}
            aria-label="Fluid intake compared with saved target"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentage === null ? undefined : Math.min(percentage, 100)}
            aria-valuetext={
              percentage === null ? undefined : percentage + '% of saved target'
            }
          >
            <svg viewBox="0 0 80 80" aria-hidden="true">
              <circle cx="40" cy="40" r="32" />
              <circle
                className="stitch-ring-fill"
                cx="40"
                cy="40"
                r="32"
                strokeDasharray={201}
                strokeDashoffset={201 - (Math.min(percentage || 0, 100) / 100) * 201}
              />
            </svg>
            <span>
              {percentage === null ? (
                <Droplet size={22} />
              ) : fluids.length ? (
                percentage + '%'
              ) : (
                '—'
              )}
            </span>
          </div>
        </div>
        <div className="stitch-fluid-footer">
          <button className="stitch-secondary-pill" onClick={() => onLog('fluids')}>
            <Droplet size={14} /> Log water
          </button>
          <span>
            {fluids.length
              ? fluids.length + ' recorded entries'
              : 'Your first sip starts here'}
          </span>
        </div>
      </section>
      <section className="stitch-marker-grid" aria-label="Daily markers">
        <button className="stitch-marker" onClick={() => onRecords('blood-pressure')}>
          <span>
            Blood pressure <Heart size={15} />
          </span>
          <strong>{bp ? bp.systolic + '/' + bp.diastolic : '—'}</strong>
          <small>
            {bp
              ? 'mmHg · ' +
                new Date(bp.measuredAt).toLocaleDateString([], {
                  month: 'short',
                  day: 'numeric',
                  timeZone: profile.timezone,
                })
              : 'No reading yet'}
          </small>
        </button>
        <button className="stitch-marker" onClick={() => onRecords('urine')}>
          <span>
            Urine <Wind size={16} />
          </span>
          <strong>
            {knownOutput.length
              ? knownOutput.reduce((sum, r) => sum + r.volumeMl!, 0).toLocaleString() +
                ' mL'
              : urine.length
                ? urine.length + ' logs'
                : '—'}
          </strong>
          <small>
            {urine.length
              ? urine.length +
                (urine.length === 1 ? ' entry today' : ' entries today') +
                (knownOutput.length < urine.length ? ' · Some volumes unknown' : '')
              : 'No entries today'}
          </small>
        </button>
        <button className="stitch-marker" onClick={() => onLog('logs')}>
          <span>
            Check-in <HeartPulse size={15} />
          </span>
          <strong className="stitch-checkin-value">
            {logs.length ? 'Recorded' : 'How are you?'}
          </strong>
          <small>{logs[0]?.description || 'Keep a note of how you feel'}</small>
        </button>
        {labCards ? (
          labCards.map(({ marker, reading }) => (
            <button
              key={marker}
              type="button"
              className="stitch-marker"
              aria-label={`View ${marker} results`}
              onClick={() => onRecords('labs', marker)}
            >
              <span>
                {marker} <FlaskConical size={15} className="shrink-0" />
              </span>
              <strong>{reading?.value ?? '—'}</strong>
              <small>
                {reading
                  ? [
                      reading.unit || 'Unit not recorded',
                      new Date(reading.measuredAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                        timeZone: profile.timezone,
                      }),
                    ].join(' · ')
                  : 'No results saved yet'}
              </small>
            </button>
          ))
        ) : (
          <button
            className="stitch-marker"
            aria-label="View lab results"
            onClick={() => onRecords('labs')}
          >
            <span>
              {lab?.marker || 'Lab results'} <FlaskConical size={15} />
            </span>
            <strong>{lab?.value ?? '—'}</strong>
            <small>
              {lab ? lab.unit || 'Unit not recorded' : 'No results saved yet'}
            </small>
          </button>
        )}
      </section>
      <button className="stitch-bean-note" onClick={onBean}>
        <span className="stitch-mascot-disc">
          <BeanMascot size={24} />
        </span>
        <span>Ask Bean about your records, or log a moment in your own words.</span>
        <ChevronRight size={17} />
      </button>
      <section className="stitch-medicine-preview" aria-labelledby="home-medicine-title">
        <header>
          <h2 id="home-medicine-title">Medicines today</h2>
          <button onClick={onMedicines}>
            All <ChevronRight size={14} />
          </button>
        </header>
        {scheduleState === 'loading' ? (
          <p role="status">Loading saved dose times…</p>
        ) : scheduleState === 'error' ? (
          <p>
            Schedule unavailable. <button onClick={onMedicines}>Open medicines</button>
          </p>
        ) : !schedule.length ? (
          <p>
            No dose times saved for today.{' '}
            <button onClick={onMedicines}>View medicines</button>
          </p>
        ) : (
          schedule.slice(0, 2).map((med) => (
            <button className="stitch-home-medicine" key={med.id} onClick={onMedicines}>
              <div>
                <strong>{med.medication.originalMedicationName}</strong>
                <small>{med.data.times?.join(' · ') || 'No time recorded'}</small>
              </div>
              <ChevronRight size={17} />
            </button>
          ))
        )}
      </section>
      <div className="stitch-section-heading">
        <h2>Quick log</h2>
        <span>Choose what to record</span>
      </div>
      <div className="stitch-quick-log" role="group" aria-label="Quick log">
        {quickActions.map(({ kind, label, icon: Icon }) => (
          <button key={kind} onClick={() => onLog(kind)}>
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="stitch-section-heading">
        <h2>Recent logs</h2>
        <button onClick={() => onRecords()}>
          All records <ArrowRight size={14} />
        </button>
      </div>
      {recent.length ? (
        <div className="stitch-recent-list">
          {recent.map((r) => (
            <button key={r.kind + r.id} onClick={() => onRecords(r.kind)}>
              <Activity size={17} />
              <div>
                <strong>{value(r)}</strong>
                <small>
                  {new Date(r.measuredAt).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    timeZone: profile.timezone,
                  })}{' '}
                  · {clock(r.measuredAt)}
                </small>
              </div>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      ) : (
        <div className="stitch-home-empty">
          <p>Your story starts with one entry.</p>
          <small>Every log gives you a clearer picture.</small>
        </div>
      )}
    </div>
  );
}
