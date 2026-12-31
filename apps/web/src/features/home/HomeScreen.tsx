import { useEffect, useState, type ReactNode } from 'react';
import {
  type LucideIcon,
  Pill,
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
  type Mood,
} from '../../../../../packages/shared/src';
import { request } from '../medical/client';
import { MoodLogSummary, MoodFace } from '../logs/MoodFace';
import { BeanMascot } from '../../ui/BeanMascot';
import './home.css';

type Schedule = {
  id: string;
  medication: { originalMedicationName?: string };
  data: { times?: string[]; timezone?: string };
};
const entryIcons = {
  fluids: Droplet,
  urine: Wind,
  'blood-pressure': Heart,
  labs: FlaskConical,
  logs: HeartPulse,
};
const quickActions = [
  { kind: 'urine', label: 'Log urination', short: 'Urine' },
  { kind: 'blood-pressure', label: 'Log blood pressure', short: 'Blood pressure' },
  { kind: 'labs', label: 'Add lab result', short: 'Lab result' },
  { kind: 'logs', label: 'New log', short: 'New log' },
] as const;

function DailyMarker({
  icon: Icon,
  mood,
  title,
  badge,
  detail,
  action,
  onOpen,
}: {
  icon: LucideIcon;
  mood?: Mood;
  title: string;
  badge?: ReactNode;
  detail: string;
  action?: string;
  onOpen: () => void;
}) {
  return (
    <button type="button" className="data-card" aria-label={action} onClick={onOpen}>
      <span className="data-card-top">
        <span className="data-icon">
          {mood ? <MoodFace mood={mood} /> : <Icon size={19} aria-hidden="true" />}
        </span>
        {badge != null && <span className="data-badge">{badge}</span>}
      </span>
      <span className="data-card-copy">
        {title}
        <small>{detail}</small>
      </span>
    </button>
  );
}

function FluidRing({
  percentage,
  logged,
}: {
  percentage: number | null;
  logged: boolean;
}) {
  if (percentage === null) {
    return (
      <div className="fluid-ring">
        <Droplet size={32} aria-hidden="true" />
      </div>
    );
  }
  const progress = Math.min(percentage, 100);
  return (
    <div
      className="fluid-ring"
      role="progressbar"
      aria-label="Fluid intake compared with saved target"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress}
      aria-valuetext={logged ? percentage + '% of saved target' : 'No entries today'}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="47" />
        {progress > 0 && (
          <circle
            cx="50"
            cy="50"
            r="47"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 - progress}
          />
        )}
      </svg>
      <span>{logged ? percentage + '%' : '—'}</span>
    </div>
  );
}

export function HomeScreen({
  profile,
  rows,
  loading,
  onLog,
  onOpenLogs,
  onRecords,
  onHistory,
  onMedicines,
  onBean,
}: {
  profile: Profile;
  rows: Record<Kind, HealthRecord[]>;
  loading: boolean;
  onLog: (kind: Kind) => void;
  onOpenLogs: () => void;
  onRecords: (kind: Kind, marker?: string) => void;
  onHistory: (record?: HealthRecord & { kind: Kind }) => void;
  onMedicines: () => void;
  onBean: () => void;
}) {
  const now = new Date();
  const today = dateKey(now.toISOString(), profile.timezone);
  const daily = (kind: Kind) =>
    rows[kind].filter((r) => dateKey(r.measuredAt, profile.timezone) === today);
  const fluids = daily('fluids'),
    urine = daily('urine'),
    latestLog = daily('logs')[0];
  const water = fluids.reduce((sum, r) => sum + (r.amountMl || 0), 0);
  const target = profile.prescribedFluidTargetMl;
  const percentage = target ? Math.round((water / target) * 100) : null;
  const bp = rows['blood-pressure'][0];
  const defaultLab =
    profile.dailyLabMarkers === null
      ? rows.labs.find((r) => r.marker === 'Creatinine') || rows.labs[0]
      : undefined;
  const labCards =
    profile.dailyLabMarkers !== null
      ? profile.dailyLabMarkers.map((marker) => ({
          marker,
          reading: rows.labs.find(
            (row) => row.marker?.toLowerCase() === marker.toLowerCase(),
          ),
        }))
      : [{ marker: defaultLab?.marker, reading: defaultLab }];
  const knownOutput = urine.filter((r) => r.volumeMl != null);
  // Each history is newest-first, so later rows cannot enter the top four.
  const recent = kinds
    .flatMap((kind) => rows[kind].slice(0, 4).map((row) => ({ ...row, kind })))
    .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))
    .slice(0, 4);
  const [schedule, setSchedule] = useState<Schedule[]>([]),
    [scheduleState, setScheduleState] = useState('loading');
  useEffect(() => {
    const controller = new AbortController();
    setScheduleState('loading');
    void request<{ data: Schedule[] }>('medication-schedules?limit=2&date=' + today, {
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) {
          setSchedule(result.data);
          setScheduleState('ready');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setScheduleState('error');
      });
    return () => controller.abort();
  }, [today]);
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
  const shortDate = (date: string) =>
    new Date(date).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      timeZone: profile.timezone,
    });
  const output = knownOutput.reduce((sum, r) => sum + (r.volumeMl ?? 0), 0);
  const outputDetail =
    knownOutput.length < urine.length
      ? `${knownOutput.length} of ${urine.length} volumes logged`
      : urine.length
        ? urine.length + (urine.length === 1 ? ' entry today' : ' entries today')
        : 'No entries today';

  return (
    <div className="stitch-home">
      <header className="home-heading">
        <span className="home-mascot">
          <BeanMascot size={34} />
        </span>
        <div>
          <h1>Today</h1>
          <small>
            {now.toLocaleDateString([], {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              timeZone: profile.timezone,
            })}{' '}
            · {profile.name.split(' ')[0]}
          </small>
        </div>
        <button aria-label="Log a measurement" onClick={() => onLog('fluids')}>
          <Plus size={18} /> Log
        </button>
      </header>
      {loading && <p role="status">Gathering your day…</p>}
      <section className="fluid-summary" aria-labelledby="fluid-title">
        <div>
          <h2 id="fluid-title">Fluid intake</h2>
          <div className="fluid-value">
            <strong>{fluids.length ? water.toLocaleString() : '—'}</strong>
            <span>{target ? '/ ' + target.toLocaleString() + ' mL' : 'mL'}</span>
          </div>
          <small>
            {target ? 'Saved target' : 'No daily target set'}
            {fluids.length ? ' · Last ' + clock(fluids[0].measuredAt) : ''}
          </small>
        </div>
        <FluidRing percentage={percentage} logged={fluids.length > 0} />
        <div className="fluid-actions">
          <button onClick={() => onLog('fluids')}>
            <Droplet size={17} /> Log water
          </button>
          <small>
            {fluids.length
              ? fluids.length + (fluids.length === 1 ? ' entry today' : ' entries today')
              : 'No entries today'}
          </small>
        </div>
      </section>
      <div className="data-grid" role="group" aria-label="Daily markers">
        <DailyMarker
          icon={Heart}
          title="Blood pressure"
          badge={
            bp && (
              <strong>
                {bp.systolic}/{bp.diastolic}
              </strong>
            )
          }
          detail={bp ? 'mmHg · ' + shortDate(bp.measuredAt) : 'No reading yet'}
          onOpen={() => onRecords('blood-pressure')}
        />
        <DailyMarker
          icon={Wind}
          title="Urine output"
          badge={
            knownOutput.length ? (
              <>
                <strong>{output.toLocaleString()}</strong> mL
              </>
            ) : undefined
          }
          detail={outputDetail}
          onOpen={() => onRecords('urine')}
        />
        <DailyMarker
          icon={HeartPulse}
          title="Logs"
          mood={latestLog?.checkIn?.mood}
          badge={latestLog?.checkIn?.mood}
          detail={
            latestLog
              ? latestLog.checkIn
                ? latestLog.notes || clock(latestLog.measuredAt)
                : latestLog.description || clock(latestLog.measuredAt)
              : 'No logs today'
          }
          onOpen={onOpenLogs}
        />
        {labCards.map(({ marker, reading }) => (
          <DailyMarker
            key={marker ?? 'labs'}
            icon={FlaskConical}
            title={marker || 'Lab results'}
            action={marker ? 'View ' + marker + ' results' : 'View lab results'}
            badge={
              reading && (
                <>
                  <strong>{reading.value}</strong> {reading.unit}
                </>
              )
            }
            detail={
              reading
                ? (reading.unit ? '' : 'No unit · ') + shortDate(reading.measuredAt)
                : 'No results saved yet'
            }
            onOpen={() => onRecords('labs', marker)}
          />
        ))}
      </div>
      <div className="home-details">
        <div className="home-extras">
          <button className="stitch-bean-note" onClick={onBean}>
            <BeanMascot size={44} />
            <span>
              <strong>Ask Bean</strong>
              <small>Ask about your records or log in your own words.</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <section
            className="stitch-medicine-preview"
            aria-labelledby="home-medicine-title"
          >
            <header>
              <h2 id="home-medicine-title">Medicines today</h2>
              <button onClick={onMedicines}>
                View medicines <ArrowRight size={15} />
              </button>
            </header>
            {scheduleState === 'loading' ? (
              <p role="status">Loading saved dose times…</p>
            ) : scheduleState === 'error' ? (
              <p>Schedule unavailable. Open Medicines to try again.</p>
            ) : !schedule.length ? (
              <div className="home-row">
                <span className="home-row-icon">
                  <Pill size={18} />
                </span>
                <p>No dose times saved for today.</p>
              </div>
            ) : (
              schedule.slice(0, 2).map((med) => (
                <button className="home-row" key={med.id} onClick={onMedicines}>
                  <span className="home-row-icon">
                    <Pill size={18} />
                  </span>
                  <span>
                    <strong>{med.medication.originalMedicationName}</strong>
                    <small>{med.data.times?.join(' · ') || 'No time recorded'}</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
              ))
            )}
          </section>
        </div>
        <div className="home-quick">
          <header>
            <h2>Quick log</h2>
            <span>Choose what to record</span>
          </header>
          <div className="stitch-quick-log" role="group" aria-label="Quick log">
            {quickActions.map(({ kind, label, short }) => {
              const Icon = entryIcons[kind];
              return (
                <button key={kind} aria-label={label} onClick={() => onLog(kind)}>
                  <Icon size={20} />
                  <span>
                    {kind === 'blood-pressure' ? (
                      <>
                        <span className="hidden min-[600px]:inline">{short}</span>
                        <span className="min-[600px]:hidden">BP</span>
                      </>
                    ) : (
                      short
                    )}
                  </span>
                  <Plus size={16} />
                </button>
              );
            })}
          </div>
        </div>
        <div className="home-recent">
          <header>
            <h2>Recent records</h2>
            <button onClick={() => onHistory()}>
              All records <ArrowRight size={15} />
            </button>
          </header>
          {recent.length ? (
            recent.map((r) => {
              const Icon = entryIcons[r.kind];
              return (
                <button
                  className="home-row"
                  key={r.kind + r.id}
                  onClick={() => onHistory(r)}
                >
                  {r.checkIn ? (
                    <MoodLogSummary record={r} zone={profile.timezone} />
                  ) : (
                    <>
                      <span className="home-row-icon">
                        <Icon size={18} />
                      </span>
                      <span>
                        <strong>{value(r)}</strong>
                        <small>
                          {shortDate(r.measuredAt)} · {clock(r.measuredAt)}
                        </small>
                      </span>
                    </>
                  )}
                  <ChevronRight size={16} />
                </button>
              );
            })
          ) : (
            <p>
              {loading ? 'Loading entries…' : 'Your recent entries will appear here.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
