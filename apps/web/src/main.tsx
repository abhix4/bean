import { HomeScreen } from './features/home/HomeScreen';
import { KnowledgeStudio } from './features/knowledge/KnowledgeStudio';
import {
  dailyChart,
  fillDailyChart,
  chartDayLabel,
} from './features/records/daily-chart';
import { ChatBoundary } from './features/agent/ChatBoundary';
import { BeanMascot } from './ui/BeanMascot';
import type { MedicalView } from './features/medical/MedicalSection';
import { profileDefaults } from './features/profile/defaults';
import { ReportsSection } from './features/reports/ReportsSection';
import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  Check,
  ChevronRight,
  Home,
  Leaf,
  Plus,
  User,
  X,
  Trash2,
  Pencil,
  Pill,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  Tooltip,
  Text,
} from 'recharts';
import {
  kinds,
  markers,
  biomarkerSuggestions,
  dateKey,
  type Kind,
  type HealthRecord,
  type Profile,
  type Page,
  labUnits,
  knownMarker,
} from '../../../packages/shared/src';
import './style.css';
import './stitch-theme.css';
import './stitch-exact.css';
import { auth, authHeaders, conversationStorageKey } from './auth/firebase';
const MedicalSection = React.lazy(() =>
  import('./features/medical/MedicalSection').then((module) => ({
    default: module.MedicalSection,
  })),
);
const AgentScreen = React.lazy(() =>
  import('./features/agent/AgentScreen').then((module) => ({
    default: module.AgentScreen,
  })),
);
import { AuthGate, SignOutButton } from './auth/AuthGate';
const labels: Record<Kind, string> = {
  fluids: 'Fluid intake',
  urine: 'Urination',
  'blood-pressure': 'Blood pressure',
  labs: 'Lab results',
  logs: 'Logs',
};
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch('/api/' + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(await authHeaders()),
      ...init?.headers,
    },
  });
  const body = (await r.json()) as { data?: T; error?: string | { message: string } };
  if (!r.ok)
    throw Error(
      typeof body.error === 'string'
        ? body.error
        : body.error?.message || 'Something went wrong',
    );
  return ('data' in body ? body.data : body) as T;
}
async function historyPage(kind: Kind, page = 1): Promise<Page<HealthRecord>> {
  const res = await fetch(`/api/${kind}?limit=100&page=${page}`, {
    headers: await authHeaders(),
  });
  const body = (await res.json()) as Page<HealthRecord> & { error?: { message: string } };
  if (!res.ok) throw Error(body.error?.message || 'Unable to load records');
  return body;
}
async function allRecords(kind: Kind) {
  const records: HealthRecord[] = [];
  let page = 1;
  for (;;) {
    const result = await historyPage(kind, page++);
    records.push(...result.data);
    if (!result.meta.hasMore) break;
  }
  return records;
}

const display = (r: HealthRecord) =>
  r.description !== undefined
    ? r.intensity == null
      ? 'Personal health log'
      : `Intensity ${r.intensity}/10`
    : r.amountMl !== undefined
      ? `${r.amountMl} ml`
      : r.systolic
        ? `${r.systolic}/${r.diastolic} mmHg`
        : r.marker
          ? `${r.value}${r.unit ? ' ' + r.unit : ' · no unit'}`
          : r.volumeMl != null
            ? `${r.volumeMl} ml`
            : 'Event recorded';
const time = (v: string) =>
  new Date(v).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function ChartAxisTick({
  x,
  y,
  payload,
  index,
  visibleTicksCount,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string | number };
  index?: number;
  visibleTicksCount?: number;
}) {
  if (x == null || y == null || payload?.value == null) return null;
  const first = index === 0;
  const last = index === (visibleTicksCount ?? 1) - 1;
  return (
    <Text
      x={Number(x)}
      y={Number(y)}
      textAnchor={first ? 'start' : last ? 'end' : 'middle'}
      verticalAnchor="start"
      className="recharts-cartesian-axis-tick-value"
      fill="#8a977f"
    >
      {chartDayLabel(String(payload.value))}
    </Text>
  );
}
const periods = ['Day', 'Week', 'Month', 'All'] as const;
type Period = (typeof periods)[number];
function PeriodFilter({
  value,
  onChange,
  label,
}: {
  value: Period;
  onChange: (period: Period) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`
  [&_[data-selected=true]]:bg-[#e7eee0] [&_[data-selected=true]]:text-[#536f48]
  bg-[#eff2e9] flex [padding:4px] rounded-[10px] mb-[18px] [&_button]:flex-1
  [&_button]:rounded-[7px] [&_button]:[padding:8px] [&_button]:text-[length:var(--type-label)]
  [&_[data-selected=true]]:bg-white
  [&_[data-selected=true]]:shadow-[0_1px_4px_#00000008]
`}
    >
      {periods.map((period) => (
        <button
          type="button"
          className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
          data-selected={value === period}
          aria-pressed={value === period}
          onClick={() => onChange(period)}
          key={period}
        >
          {period}
        </button>
      ))}
    </div>
  );
}
const userProfileDefaults = (saved: Partial<Profile> | null = null) =>
  profileDefaults(
    saved,
    auth?.currentUser ?? null,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );

function App() {
  const [medicalView, setMedicalView] = useState<MedicalView | null>(null);
  const [recordView, setRecordView] = useState<'analytics' | 'history'>('analytics');
  const [labMarker, setLabMarker] = useState('');
  const [reportsOpen, setReportsOpen] = useState(false),
    [initialReportId, setInitialReportId] = useState<string | null>(null),
    [highlightedLab, setHighlightedLab] = useState<string | null>(null);
  useEffect(() => {
    if (highlightedLab && !reportsOpen)
      document
        .getElementById('lab-record-' + highlightedLab)
        ?.scrollIntoView({ block: 'center' });
  }, [highlightedLab, reportsOpen]);
  const [tab, setTab] = useState('Home'),
    [profile, setProfile] = useState<Profile>(() => userProfileDefaults()),
    [rows, setRows] = useState<Record<Kind, HealthRecord[]>>({
      fluids: [],
      urine: [],
      'blood-pressure': [],
      labs: [],
      logs: [],
    }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [modal, setModal] = useState<Kind | null>(null),
    [edit, setEdit] = useState<HealthRecord | null>(null),
    [category, setCategory] = useState<Kind>('fluids'),
    [period, setPeriod] = useState<Period>('Month'),
    [logPeriod, setLogPeriod] = useState<Period>('Week'),
    [toast, setToast] = useState('');
  async function refresh() {
    setLoading(true);
    try {
      const [p, ...r] = await Promise.all([
        api<Profile>('profile'),
        ...kinds.map((k) => allRecords(k)),
      ]);
      setProfile(userProfileDefaults(p as Profile));
      setRows(
        Object.fromEntries(kinds.map((k, i) => [k, r[i]])) as Record<
          Kind,
          HealthRecord[]
        >,
      );
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(''), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function open(k: Kind, r?: HealthRecord) {
    setEdit(r || null);
    setModal(k);
  }
  const labMarkerOptions = [
    ...new Set([
      ...rows.labs.map((r) => r.marker).filter((m): m is string => !!m),
      ...markers,
    ]),
  ];
  const labMarkerValue = labMarkerOptions.includes(labMarker) ? labMarker : '';
  return (
    <div
      data-testid="mobile-app"
      data-screen={tab.toLowerCase()}
      className={`
  kidney-app max-w-[430px] min-h-[100dvh] [margin:auto] bg-[#fafbf7] relative
  overflow-x-clip shadow-[0_0_70px_#34473709] w-full
`}
    >
      <main className="kidney-main [padding:9px_24px_110px] max-[360px]:px-[18px]">
        {tab === 'Home' && (
          <HomeScreen
            profile={profile}
            rows={rows}
            loading={loading}
            onLog={open}
            onBean={() => setTab('Agent')}
            onMedicines={() => setTab('Medicines')}
            onRecords={(kind) => {
              setMedicalView(null);
              setReportsOpen(false);
              if (kind === 'logs') setTab('Logs');
              else {
                if (kind) setCategory(kind);
                setTab('Records');
                if (kind === 'labs') setPeriod('All');
              }
            }}
          />
        )}
        {tab === 'Records' && (
          <div className="exact-records">
            <header className="bean-records-heading">
              <h1>
                {medicalView === 'documents'
                  ? 'Documents'
                  : reportsOpen
                    ? 'Lab reports'
                    : 'Records'}
              </h1>
              <p>
                {medicalView === 'documents'
                  ? 'Your reports, prescriptions & notes'
                  : reportsOpen
                    ? 'Original reports & reviewed results'
                    : 'Logs, labs & patterns'}
              </p>
              {!medicalView && !reportsOpen ? (
                <button className="stitch-header-action" onClick={() => open(category)}>
                  <Plus size={16} /> Log
                </button>
              ) : (
                <button
                  className="stitch-header-action"
                  onClick={() => {
                    setMedicalView(null);
                    setReportsOpen(false);
                    setInitialReportId(null);
                  }}
                >
                  Back
                </button>
              )}
            </header>
            <div className="bean-records-navigation">
              {!medicalView && !reportsOpen && (
                <div className="stitch-view-tabs" role="tablist" aria-label="Record view">
                  {(['analytics', 'history'] as const).map((view) => (
                    <button
                      key={view}
                      role="tab"
                      aria-selected={recordView === view}
                      onClick={() => setRecordView(view)}
                    >
                      {view === 'analytics' ? 'Analytics' : 'History'}
                    </button>
                  ))}
                </div>
              )}
              {!medicalView && !reportsOpen && (
                <div className="exact-category-pills" aria-label="Record categories">
                  {(
                    [
                      ['fluids', 'Fluids & output'],
                      ['blood-pressure', 'Vitals & symptoms'],
                      ['labs', 'Labs'],
                    ] as const
                  ).map(([value, text]) => (
                    <button
                      key={value}
                      aria-pressed={
                        value === 'fluids'
                          ? category === 'fluids' || category === 'urine'
                          : category === value
                      }
                      onClick={() => {
                        setCategory(value);
                        if (value === 'labs') setPeriod('All');
                      }}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {medicalView ? (
              <React.Suspense fallback={<p role="status">Loading medical records…</p>}>
                <MedicalSection
                  timezone={profile.timezone}
                  onAskBean={() => setTab('Agent')}
                  key={medicalView}
                  view={medicalView}
                  onChanged={() => void refresh()}
                  onOpenLabs={(id) => {
                    setMedicalView(null);
                    setInitialReportId(id);
                    setReportsOpen(true);
                  }}
                />
              </React.Suspense>
            ) : reportsOpen ? (
              <ReportsSection
                initialReportId={initialReportId}
                onRecordsChanged={() => void refresh()}
                onLabRecord={(id) => {
                  setReportsOpen(false);
                  setCategory('labs');
                  setPeriod('All');
                  setHighlightedLab(id);
                  setRecordView('history');
                }}
              />
            ) : (
              <>
                <div className="exact-record-context">
                  <span>
                    {category === 'labs'
                      ? 'Labs'
                      : category === 'blood-pressure'
                        ? 'Vitals & symptoms'
                        : 'Fluids & output'}{' '}
                    · {rows[category].length} entries
                  </span>
                  <label>
                    <span className="sr-only">Filter records by period</span>
                    <select
                      aria-label="Filter records by period"
                      value={period}
                      onChange={(event) => setPeriod(event.target.value as Period)}
                    >
                      <option value="Day">Today</option>
                      <option value="Week">Last 7 days</option>
                      <option value="Month">Last 30 days</option>
                      <option value="All">All time</option>
                    </select>
                  </label>
                </div>
                <div
                  className="bean-measurement-types exact-parameters"
                  aria-label={category === 'labs' ? 'Biomarker' : 'Measurement types'}
                >
                  {category === 'labs'
                    ? labMarkerOptions.map((m) => (
                        <button
                          key={m}
                          type="button"
                          aria-pressed={labMarkerValue === m}
                          onClick={() => setLabMarker(m)}
                        >
                          {m}
                        </button>
                      ))
                    : (category === 'fluids' || category === 'urine'
                        ? ['fluids', 'urine']
                        : ['blood-pressure', 'logs']
                      ).map((value) => {
                        const k = value as Kind;
                        return (
                          <button
                            key={k}
                            aria-pressed={category === k}
                            onClick={() => {
                              if (k === 'logs') setTab('Logs');
                              else setCategory(k);
                            }}
                          >
                            {k === 'fluids'
                              ? 'Fluids'
                              : k === 'blood-pressure'
                                ? 'BP'
                                : k === 'logs'
                                  ? 'Symptoms'
                                  : labels[k]}
                          </button>
                        );
                      })}
                </div>
                <RecordList
                  view={recordView}
                  key={category}
                  marker={labMarkerValue}
                  onMarkerChange={setLabMarker}
                  onShowAll={() => setPeriod('All')}
                  rows={rows[category]}
                  highlightedId={highlightedLab}
                  onOpenReport={(id) => {
                    setInitialReportId(id);
                    setReportsOpen(true);
                  }}
                  loading={loading}
                  kind={category}
                  period={period}
                  zone={profile.timezone}
                  edit={(r) => open(category, r)}
                  remove={async (r) => {
                    if (confirm('Delete this entry? This cannot be undone.')) {
                      try {
                        await api(category + '/' + r.id, { method: 'DELETE' });
                        setToast('Entry deleted');
                        void refresh();
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }
                  }}
                />
              </>
            )}
          </div>
        )}
        {tab === 'Logs' && (
          <>
            <header className="bean-records-heading">
              <h1>Logs</h1>
              <p>Keep track of changes in how you feel and other health events.</p>
            </header>
            <p className="mb-[18px] text-[length:var(--type-label)] leading-[1.8] text-[#8a9681]">
              Record anything you want to remember, such as palpitations, dehydration, or
              a side effect. These are personal notes, not a medical assessment.
            </p>
            <div
              data-ui="section-heading"
              className="flex items-center justify-between [margin:20px_0_14px] gap-[10px]"
            >
              <h2 className="font-[family-name:var(--font-ui)] text-[length:var(--type-label)] font-[700]">
                Log history
              </h2>
              <button
                className="flex items-center gap-[4px] rounded-[8px] bg-[#607e5c] [padding:8px_10px] text-[length:var(--type-label)] text-white"
                onClick={() => open('logs')}
              >
                <Plus size={15} />
                Log event
              </button>
            </div>
            <PeriodFilter
              value={logPeriod}
              onChange={setLogPeriod}
              label="Filter logs by period"
            />
            <RecordList
              key="logs"
              rows={rows.logs}
              kind="logs"
              period={logPeriod}
              zone={profile.timezone}
              loading={loading}
              edit={(record) => open('logs', record)}
              remove={async (record) => {
                if (!confirm('Delete this log entry? This cannot be undone.')) return;
                try {
                  await api('logs/' + record.id, { method: 'DELETE' });
                  setToast('Log entry deleted');
                  void refresh();
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            />
          </>
        )}
        {tab === 'Medicines' && (
          <>
            <React.Suspense fallback={<p role="status">Loading medicines…</p>}>
              <MedicalSection
                timezone={profile.timezone}
                onAskBean={() => setTab('Agent')}
                view="medications"
                onChanged={() => void refresh()}
                onOpenLabs={(id) => {
                  setTab('Records');
                  setMedicalView(null);
                  setInitialReportId(id);
                  setReportsOpen(true);
                }}
              />
            </React.Suspense>
          </>
        )}
        {tab === 'Agent' && (
          <ChatBoundary>
            <React.Suspense
              fallback={
                <p
                  className="[padding:25px] text-[#929d87] text-[length:var(--type-label)]"
                  role="status"
                >
                  Opening your companion…
                </p>
              }
            >
              <AgentScreen
                onExit={() => setTab('Home')}
                timezone={profile.timezone}
                onRecordsChanged={() => void refresh()}
              />
            </React.Suspense>
          </ChatBoundary>
        )}
        {tab === 'Profile' && (
          <div className="kidney-profile">
            <header className="kidney-profile-heading">
              <h1>Profile</h1>
              <p>
                {profile.name || 'Your profile'}
                {profile.dateOfBirth
                  ? ' · Born ' +
                    new Date(profile.dateOfBirth + 'T12:00:00').toLocaleDateString(
                      undefined,
                      { month: 'short', day: 'numeric', year: 'numeric' },
                    )
                  : ''}
              </p>
            </header>
            <section className="kidney-profile-account" aria-label="Your account">
              <span className="kidney-profile-avatar" aria-hidden="true">
                {profile.name
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')
                  .toUpperCase()}
              </span>
              <div className="kidney-profile-identity">
                <strong>{profile.name}</strong>
                <span>
                  {auth?.currentUser
                    ? 'Your connected account'
                    : 'Synthetic demo account'}
                </span>
              </div>
              <SignOutButton />
            </section>
            {loading ? (
              <p role="status">Loading your profile…</p>
            ) : error ? (
              <p role="status">
                Your profile could not be loaded. Retry below before editing.
              </p>
            ) : (
              <ProfileForm
                profile={profile}
                onDocuments={() => {
                  setTab('Records');
                  setMedicalView('documents');
                  setReportsOpen(false);
                }}
                save={async (p) => {
                  const saved = await api<Profile>('profile', {
                    method: 'PATCH',
                    body: JSON.stringify(p),
                  });
                  setProfile(userProfileDefaults(saved));
                  setToast('Your profile is saved');
                }}
              />
            )}
            <details
              className="kidney-profile-disclosure kidney-profile-data"
              aria-labelledby="profile-data-title"
            >
              <summary>
                <span className="kidney-profile-section-icon">
                  <Leaf size={18} />
                </span>
                <span>
                  <h2 id="profile-data-title">Privacy &amp; data</h2>
                  <small>Export or delete your data</small>
                </span>
                <ChevronRight className="kidney-profile-chevron" size={18} />
              </summary>
              <div className="kidney-profile-disclosure-content">
                <p>
                  Medical details are optional. Gemini processes your chat and relevant
                  records when you give consent in the companion.
                </p>
                {!auth?.currentUser && (
                  <p className="kidney-profile-demo-note">
                    You’re exploring the demo. Use synthetic data only.
                  </p>
                )}
                <button
                  className="kidney-profile-data-action"
                  onClick={() => {
                    const blob = new Blob(
                      [JSON.stringify({ profile, records: rows }, null, 2)],
                      { type: 'application/json' },
                    );
                    const a = document.createElement('a');
                    a.href = URL.createObjectURL(blob);
                    a.download = 'bean-records.json';
                    a.click();
                    URL.revokeObjectURL(a.href);
                  }}
                >
                  <Download size={17} />
                  <span>
                    <strong>Export my data</strong>
                    <small>Download your profile and health records</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
                <button
                  className="kidney-profile-data-action kidney-profile-delete"
                  onClick={async () => {
                    if (
                      !confirm(
                        'Permanently delete your profile, records, conversations and original reports?',
                      )
                    )
                      return;
                    try {
                      await api('profile', { method: 'DELETE' });
                      localStorage.removeItem(conversationStorageKey());
                      localStorage.removeItem('kanso-conversation');
                      location.reload();
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <Trash2 size={17} />
                  <span>
                    <strong>Delete all my data</strong>
                    <small>Permanently remove your saved information</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </details>
          </div>
        )}
        {error && (
          <div
            className={`
  [padding:14px] bg-[#f9eae3] text-[#a26e55] text-[length:var(--type-label)] rounded-[10px]
  [margin:15px_0] leading-[1.6] [&_button]:block
  [&_button]:[text-decoration:underline] [&_button]:mt-[8px]
`}
            role="alert"
          >
            {error}
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
              onClick={() => {
                setError('');
                void refresh();
              }}
            >
              Retry
            </button>
          </div>
        )}
      </main>
      <nav
        data-ui="bottom-nav"
        aria-label="Main navigation"
        className={`
  kidney-nav
  fixed bottom-[0] left-[50%] [transform:translateX(-50%)] w-[min(430px,_100%)]
  bg-[#fafbf7f5] backdrop-blur-[12px] [border-top:1px_solid_#e8ece1] flex
  z-[20] [padding:10px_15px_calc(12px_+_env(safe-area-inset-bottom))]
  [&_button]:relative [&_button]:flex-1 [&_button]:flex [&_button]:flex-col
  [&_button]:items-center [&_button]:gap-[5px] [&_button]:text-[length:var(--type-label)]
  [&_button]:text-[#9ba493] [&_button]:min-h-[43px]
  [&_button_>_span]:[padding:3px_14px] [&_button_>_span]:rounded-[10px]
  [&_[data-active=true]]:text-[#5c785b] [&_[data-active=true]]:font-[600]
  [&_[data-active=true]_>_span]:bg-[#edf2e6] [&_i]:absolute [&_i]:bottom-[-5px]
  [&_i]:w-[3px] [&_i]:h-[3px] [&_i]:bg-[#6f8b60] [&_i]:rounded-full
`}
      >
        {[
          { name: 'Home', icon: Home },
          { name: 'Records', icon: Activity },
          { name: 'Agent', icon: BeanMascot },
          { name: 'Medicines', icon: Pill },
          { name: 'Profile', icon: User },
        ].map(({ name, icon: Icon }) => (
          <button
            className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
            data-active={tab === name || (tab === 'Logs' && name === 'Records')}
            data-bean={name === 'Agent'}
            aria-label={name === 'Agent' ? 'Ask Bean' : undefined}
            onClick={() => {
              setTab(name);
              setError('');
              window.scrollTo(0, 0);
            }}
            key={name}
          >
            <span>
              <Icon size={21} />
            </span>
            {name !== 'Agent' ? name : <b className="stitch-ask-label">Ask Bean</b>}
            {tab === name && <i />}
          </button>
        ))}
      </nav>
      {toast && (
        <div
          className={`
  fixed bottom-[95px] left-[50%] [transform:translateX(-50%)] w-[max-content]
  max-w-[90%] flex items-center gap-[10px] [padding:14px_20px] bg-[#3f5d3e]
  text-white rounded-[12px] shadow-[0_6px_24px_#0002] text-[length:var(--type-label)] z-[60]
`}
        >
          <Check size={17} />
          {toast}
        </div>
      )}
      {modal && (
        <LogModal
          key={edit?.id ?? 'new'}
          onKindChange={setModal}
          kind={modal}
          record={edit}
          close={() => setModal(null)}
          save={async (data, key) => {
            await api(modal + (edit ? '/' + edit.id : ''), {
              method: edit ? 'PATCH' : 'POST',
              headers: { 'Idempotency-Key': key },
              body: JSON.stringify(data),
            });
            setToast(edit ? 'Entry updated' : 'A little moment, recorded');
            void refresh();
          }}
        />
      )}
    </div>
  );
}
function RecordList({
  rows,
  kind,
  period,
  view = 'both',
  marker = '',
  onMarkerChange = () => {},
  edit,
  remove,
  loading = false,
  highlightedId,
  onOpenReport,
  onShowAll,
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: {
  rows: HealthRecord[];
  view?: 'analytics' | 'history' | 'both';
  kind: Kind;
  period: string;
  marker?: string;
  onMarkerChange?: (marker: string) => void;
  edit: (r: HealthRecord) => void;
  remove: (r: HealthRecord) => Promise<void>;
  zone?: string;
  loading?: boolean;
  highlightedId?: string | null;
  onShowAll?: () => void;
  onOpenReport?: (id: string) => void;
}) {
  const [selectedUnit, setSelectedUnit] = useState(''),
    [selectedSpecimen, setSelectedSpecimen] = useState('');
  useEffect(() => {
    setSelectedUnit('');
  }, [marker]);
  if (loading)
    return (
      <p
        className="[padding:25px] text-[#929d87] text-[length:var(--type-label)]"
        role="status"
      >
        Loading your records…
      </p>
    );
  const days =
    period === 'Day' ? 1 : period === 'Week' ? 7 : period === 'Month' ? 30 : Infinity;
  const filtered = rows.filter(
    (r) =>
      (kind !== 'labs' || !marker || r.marker === marker) &&
      (period === 'All' ||
        (dateKey(r.measuredAt, zone) >=
          dateKey(new Date(Date.now() - (days - 1) * 86400000).toISOString(), zone) &&
          dateKey(r.measuredAt, zone) <= dateKey(new Date().toISOString(), zone))),
  );
  const chartRows = kind === 'logs' || (kind === 'labs' && !marker) ? [] : filtered;
  const units = [...new Set(chartRows.map((r) => r.unit ?? ''))];
  const unit = units.includes(selectedUnit) ? selectedUnit : units[0];
  const unitRows = chartRows.filter((r) => kind !== 'labs' || (r.unit ?? '') === unit);
  const specimens = [...new Set(unitRows.map((r) => r.specimenType ?? ''))];
  const specimen = specimens.includes(selectedSpecimen) ? selectedSpecimen : specimens[0];
  const recordedChart =
    kind === 'logs'
      ? []
      : dailyChart(
          unitRows.filter((r) => kind !== 'labs' || (r.specimenType ?? '') === specimen),
          kind,
          zone,
        );
  const today = dateKey(new Date().toISOString(), zone);
  const rangeStart =
    period === 'Day'
      ? today
      : period === 'Week'
        ? dateKey(new Date(Date.now() - 6 * 86400000).toISOString(), zone)
        : period === 'Month'
          ? dateKey(new Date(Date.now() - 29 * 86400000).toISOString(), zone)
          : null;
  const chart =
    recordedChart.length && rangeStart
      ? fillDailyChart(recordedChart, rangeStart, today)
      : recordedChart;
  const chartTicks = chart.length
    ? [
        ...new Set([
          chart[0].day,
          chart[Math.floor((chart.length - 1) / 2)].day,
          chart[chart.length - 1].day,
        ]),
      ]
    : [];
  return (
    <>
      {kind === 'labs' && units.length > 1 && (
        <label
          className={`
  flex items-center justify-between text-[length:var(--type-label)] text-[#8c9683] mb-[15px]
  [&_input]:w-[155px] [&_input]:[margin:0]
`}
        >
          Chart unit
          <select
            aria-label="Chart unit"
            className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
            value={unit}
            onChange={(e) => setSelectedUnit(e.target.value)}
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {u || 'No unit reported'}
              </option>
            ))}
          </select>
        </label>
      )}
      {kind === 'labs' && specimens.length > 1 && (
        <label className="block mb-[15px]">
          Chart specimen
          <select
            aria-label="Chart specimen"
            value={specimen}
            onChange={(e) => setSelectedSpecimen(e.target.value)}
          >
            {specimens.map((item) => (
              <option key={item} value={item}>
                {item || 'Not recorded'}
              </option>
            ))}
          </select>
        </label>
      )}
      {view !== 'history' && chart.length > 0 && (
        <div className="[padding:20px_0] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#8a977f]">
          <span>
            {kind === 'labs'
              ? `${marker} · ${unit || 'no unit'}${specimen ? ' · ' + specimen : ''}`
              : labels[kind]}
            {' · '}
            {kind === 'urine'
              ? 'Daily frequency (recorded events)'
              : kind === 'fluids'
                ? 'Daily recorded total (ml)'
                : 'Latest reading each day'}
          </span>
          <div className="stitch-record-summary">
            <strong>
              {kind === 'fluids'
                ? filtered
                    .reduce((total, row) => total + (row.amountMl ?? 0), 0)
                    .toLocaleString()
                : kind === 'urine'
                  ? filtered.length
                  : kind === 'blood-pressure'
                    ? `${recordedChart.at(-1)?.systolic ?? '—'}/${recordedChart.at(-1)?.diastolic ?? '—'}`
                    : (recordedChart.at(-1)?.value ?? '—')}
            </strong>
            <span>
              {kind === 'fluids'
                ? 'mL recorded'
                : kind === 'urine'
                  ? 'recorded events'
                  : kind === 'blood-pressure'
                    ? 'mmHg · latest recorded'
                    : `${unit || 'no unit'} · latest recorded`}
            </span>
          </div>
          <ResponsiveContainer width="100%" height={150}>
            <ComposedChart data={chart}>
              <defs>
                <linearGradient id="sage" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#7b9e89" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#7b9e89" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="day"
                ticks={chartTicks}
                tick={ChartAxisTick}
                interval={0}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
              {kind === 'fluids' || kind === 'urine' ? (
                <Bar
                  dataKey="value"
                  fill="#171717"
                  maxBarSize={32}
                  radius={[6, 6, 0, 0]}
                />
              ) : (
                <Area
                  type="linear"
                  dot={{ r: 3 }}
                  connectNulls={false}
                  dataKey="value"
                  stroke="#171717"
                  fill="#f0f0f0"
                  strokeWidth={2}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      {view !== 'analytics' && filtered.length ? (
        filtered.map((r) => (
          <div
            className={`
  flex items-center gap-[9px] [padding:18px_0] [border-bottom:1px_solid_#e5e9de]
  [&_>_div]:flex [&_>_div]:flex-col [&_>_div]:gap-[7px] [&_>_div]:flex-1
  [&_b]:text-[length:var(--type-label)] [&_b]:font-[500] [&_strong]:text-[length:var(--type-subtitle)] [&_strong]:font-[500]
  [&_span]:text-[length:var(--type-label)] [&_span]:text-[#939c89] [&_button]:[padding:10px]
  [&_button]:text-[#8e9b83]
`}
            key={r.id}
            id={'lab-record-' + r.id}
            data-highlighted={r.id === highlightedId}
          >
            <div>
              <b>{r.description || r.marker || labels[kind]}</b>
              <strong>{display(r)}</strong>
              {kind === 'logs' && r.location && <span>Location: {r.location}</span>}
              {kind === 'logs' && r.duration && <span>Duration: {r.duration}</span>}
              {kind === 'logs' && r.notes && <span>Note: {r.notes}</span>}
              {r.sourceType?.startsWith('report') && (
                <span>
                  Imported from a user-reviewed report
                  {r.sourceType === 'report_edited' ? ' · edited afterward' : ''}
                  {!r.reportId ? ' · original deleted' : ''}
                </span>
              )}
              {r.reportId && onOpenReport && (
                <button
                  className="cursor-pointer text-left text-[length:var(--type-label)] text-[#627f58] underline"
                  onClick={() => onOpenReport(r.reportId!)}
                >
                  View source report
                </button>
              )}
              <span>
                {new Date(r.measuredAt).toLocaleDateString()} · {time(r.measuredAt)}
              </span>
            </div>
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
              aria-label="Edit entry"
              onClick={() => edit(r)}
            >
              <Pencil size={16} />
            </button>
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
              aria-label="Delete entry"
              onClick={() => void remove(r)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))
      ) : !filtered.length || (view === 'analytics' && !chart.length) ? (
        <div
          className={`
  text-center [padding:28px_8px] text-[#92a184] [&_>_svg]:[margin:auto_auto_10px]
  [&_p]:text-[length:var(--type-label)] [&_p]:text-[#7e8977] [&_p]:leading-[1.8] [&_span]:block
  [&_span]:text-[length:var(--type-label)] [&_span]:mt-[3px] [&_span]:text-[#a0a794] [&_h3]:text-[length:var(--type-label)]
  [&_h3]:[margin:10px_0]
`}
        >
          <Activity size={28} />
          <h3>
            {rows.length
              ? 'No entries match these filters.'
              : kind === 'logs'
                ? 'Your health log is ready when you need it.'
                : 'Your story starts with one entry.'}
          </h3>
          {rows.length ? (
            <>
              <button
                className="mt-[12px] cursor-pointer rounded-[8px] border border-[#dce5d5] px-[12px] py-[9px] text-[length:var(--type-label)] text-[#607756]"
                onClick={() => onShowAll?.()}
              >
                Show all dates
              </button>
              {kind === 'labs' && marker && (
                <button
                  className="mt-[12px] ml-[8px] cursor-pointer rounded-[8px] border border-[#dce5d5] px-[12px] py-[9px] text-[length:var(--type-label)] text-[#607756]"
                  onClick={() => {
                    onMarkerChange('');
                    setSelectedUnit('');
                  }}
                >
                  Show all biomarkers
                </button>
              )}
            </>
          ) : (
            <p>
              {kind === 'labs'
                ? 'Add a result here, or review a report in Lab reports.'
                : kind === 'logs'
                  ? 'Add an entry whenever you want to remember a health event.'
                  : 'No records in this period. Add a measurement whenever you’re ready.'}
            </p>
          )}
        </div>
      ) : null}
    </>
  );
}
function LogModal({
  kind,
  onKindChange,
  record,
  close,
  save,
}: {
  kind: Kind;
  onKindChange: (kind: Kind) => void;
  record: HealthRecord | null;
  close: () => void;
  save: (data: unknown, key: string) => Promise<void>;
}) {
  const [requestKey] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const closeTimer = useRef<number | null>(null);
  const [selectedMarker, setSelectedMarker] = useState(record?.marker || 'Creatinine');
  useEffect(() => {
    setError('');
  }, [kind]);
  useEffect(
    () => () => {
      if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    },
    [],
  );
  const requestClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    closeTimer.current = window.setTimeout(close, reduced ? 0 : 240);
  };
  const suggestedUnits = labUnits[knownMarker(selectedMarker)!] || [];
  const localDate = (s: string) => {
    const d = new Date(s);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };
  return (
    <div
      className={`
  kidney-log-overlay fixed [inset:0] left-[50%] [transform:translateX(-50%)] w-[min(430px,_100%)]
  bg-[#263d3055] backdrop-blur-[3px] z-[50] flex items-end
  ${closing ? 'is-closing' : ''}
`}
      onClick={requestClose}
    >
      <section
        className="exact-log-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${record ? 'Edit' : 'Log'} ${kind === 'logs' ? 'health event' : labels[kind]}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-[35px] h-[4px] bg-[#d7ddce] rounded-[3px] [margin:auto]" />
        <div
          data-ui="section-heading"
          className={`
  flex items-center justify-between [margin:26px_0_14px] gap-[10px]
  [&_h2]:font-[family-name:var(--font-ui)] [&_h2]:text-[length:var(--type-label)] [&_h2]:font-[700]
  [&_h2]:tracking-[-0.3px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#96a08f]
`}
        >
          <h2>{record ? 'Edit entry' : 'Log'}</h2>
          <button
            className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait [padding:6px] text-[#8b9981]
`}
            onClick={requestClose}
            aria-label="Close"
          >
            <X size={21} />
          </button>
        </div>
        <p className="text-[#9aa38f] text-[length:var(--type-label)]">
          What would you like to note?
        </p>
        {!record && (
          <div
            className="stitch-filter-pills stitch-log-kinds"
            role="group"
            aria-label="Entry type"
          >
            {kinds.map((value) => (
              <button
                key={value}
                disabled={saving}
                aria-label={labels[value]}
                aria-pressed={kind === value}
                onClick={() => onKindChange(value)}
              >
                {value === 'fluids'
                  ? 'Fluids'
                  : value === 'blood-pressure'
                    ? 'BP'
                    : value === 'logs'
                      ? 'Symptoms'
                      : value === 'labs'
                        ? 'Lab'
                        : 'Urination'}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const measuredAt = new Date(String(form.get('measuredAt'))).toISOString();
            let data: unknown;
            const num = (n: string) => Number(form.get(n));
            if (kind === 'fluids')
              data = {
                measuredAt,
                amountMl: num('amountMl'),
                fluidType: form.get('fluidType'),
              };
            if (kind === 'urine')
              data = {
                measuredAt,
                volumeMl: form.get('volumeMl') ? num('volumeMl') : null,
                notes: form.get('notes'),
              };
            if (kind === 'blood-pressure')
              data = {
                measuredAt,
                systolic: num('systolic'),
                diastolic: num('diastolic'),
              };
            if (kind === 'labs')
              data = {
                measuredAt,
                marker: form.get('marker'),
                value: num('value'),
                unit: form.get('unit'),
                notes: form.get('notes'),
              };
            if (kind === 'logs') {
              const intensity = String(form.get('intensity') ?? '');
              data = {
                measuredAt,
                description: form.get('description'),
                intensity: intensity ? Number(intensity) : null,
                location: String(form.get('location') ?? '').trim() || null,
                duration: String(form.get('duration') ?? '').trim() || null,
                notes: form.get('notes'),
              };
            }
            setSaving(true);
            try {
              await save(data, requestKey);
              requestClose();
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setSaving(false);
            }
          }}
        >
          {kind === 'fluids' && (
            <>
              <label>
                Amount (ml)
                <input
                  className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                  name="amountMl"
                  type="number"
                  min="1"

                  required
                  defaultValue={record?.amountMl || 250}
                />
              </label>
              <div className="stitch-amount-presets" aria-label="Amount presets">
                {[150, 250, 350].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    onClick={(event) => {
                      const input = event.currentTarget.form?.elements.namedItem(
                        'amountMl',
                      ) as HTMLInputElement | null;
                      if (input) {
                        input.value = String(amount);
                        input.focus();
                      }
                    }}
                  >
                    {amount} <span>ml</span>
                  </button>
                ))}
              </div>
              <label>
                Fluid type
                <select
                  className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                  name="fluidType"
                  defaultValue={record?.fluidType || 'Water'}
                >
                  {['Water', 'Tea', 'Coffee', 'Milk', 'Juice', 'Other'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {kind === 'urine' && (
            <label>
              Volume (ml){' '}
              <span className="text-[#9aa38f] text-[length:var(--type-label)]">
                · optional
              </span>
              <input
                className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                name="volumeMl"
                type="number"
                min="0"

                placeholder="Leave blank if not measured"
                defaultValue={record?.volumeMl ?? ''}
              />
            </label>
          )}
          {kind === 'blood-pressure' && (
            <div className="flex gap-[12px] [&_>_label]:w-[50%]">
              <label>
                Systolic (mmHg)
                <input
                  className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                  name="systolic"
                  type="number"
                  min="1"

                  required
                  placeholder="120"
                  defaultValue={record?.systolic}
                />
              </label>
              <label>
                Diastolic (mmHg)
                <input
                  className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                  name="diastolic"
                  type="number"
                  min="1"

                  required
                  placeholder="80"
                  defaultValue={record?.diastolic}
                />
              </label>
            </div>
          )}
          {kind === 'labs' && (
            <>
              <label>
                Lab marker
                <input
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="marker"
                  value={selectedMarker}
                  onChange={(e) => setSelectedMarker(e.target.value)}
                  list="lab-marker-options"
                  required
                  maxLength={120}
                />
                <datalist id="lab-marker-options">
                  {biomarkerSuggestions.map(({ name, category }) => (
                    <option key={name} value={name} label={category} />
                  ))}
                </datalist>
              </label>
              <div className="flex gap-[12px] [&_>_label]:w-[50%]">
                <label>
                  Value
                  <input
                    className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                    name="value"
                    type="number"
                    step="any"
                    min="0"
                    required
                    defaultValue={record?.value}
                  />
                </label>
                <label>
                  Original unit
                  <input
                    className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                    name="unit"
                    key={selectedMarker}
                    maxLength={40}
                    list="lab-unit-options"
                    defaultValue={record?.marker === selectedMarker ? record.unit : ''}
                    placeholder="No unit (leave blank)"
                  />
                  <datalist id="lab-unit-options">
                    {suggestedUnits.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </label>
              </div>
            </>
          )}
          {kind === 'logs' && (
            <>
              <label>
                What would you like to log?
                <input
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="description"
                  required
                  maxLength={200}
                  defaultValue={record?.description}
                  placeholder="For example, palpitations or dehydration"
                />
              </label>
              <label>
                Intensity · optional, 1–10
                <select
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="intensity"
                  defaultValue={record?.intensity ?? ''}
                >
                  <option value="">Not rated</option>
                  {Array.from({ length: 10 }, (_, index) => index + 1).map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Location · optional
                <input
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="location"
                  maxLength={160}
                  defaultValue={record?.location ?? ''}
                  placeholder="Where did you notice it?"
                />
              </label>
              <label>
                Duration · optional
                <input
                  className="block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px] text-[#485640] mt-[8px]"
                  name="duration"
                  maxLength={120}
                  defaultValue={record?.duration ?? ''}
                  placeholder="For example, about 30 minutes"
                />
              </label>
            </>
          )}
          <details className="exact-log-timestamp">
            <summary>
              <span>
                {new Date(record?.measuredAt || new Date().toISOString()).toLocaleString(
                  undefined,
                  { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' },
                )}
              </span>
              <span>Change</span>
            </summary>{' '}
            <label>
              {kind === 'logs' ? 'When did it happen?' : 'Date & time'}
              <input
                className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
                type="datetime-local"
                name="measuredAt"
                required
                defaultValue={localDate(record?.measuredAt || new Date().toISOString())}
              />
            </label>
          </details>
          {(kind === 'urine' || kind === 'labs' || kind === 'logs') && (
            <label>
              {kind === 'logs' ? 'Additional notes' : 'Notes'}{' '}
              <span className="text-[#9aa38f] text-[length:var(--type-label)]">
                · optional
              </span>
              <textarea
                className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4 min-h-[75px] resize-y
`}
                name="notes"
                defaultValue={record?.notes}
              />
            </label>
          )}
          {error && (
            <p
              className={`
  [padding:14px] bg-[#f9eae3] text-[#a26e55] text-[length:var(--type-label)] rounded-[10px]
  [margin:15px_0] leading-[1.6] [&_button]:block
  [&_button]:[text-decoration:underline] [&_button]:mt-[8px]
`}
            >
              {error}
            </p>
          )}
          <button
            className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait flex items-center justify-center gap-[10px] bg-[#627f58]
  text-white w-full rounded-[10px] [padding:14px] text-[length:var(--type-label)]
`}
            disabled={saving}
          >
            {saving ? 'Saving…' : record ? 'Save changes' : 'Save entry'}
            <Check size={17} />
          </button>
        </form>
      </section>
    </div>
  );
}
function ProfileForm({
  profile,
  onDocuments,
  save,
}: {
  profile: Profile;
  onDocuments: () => void;
  save: (p: Profile) => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  return (
    <form
      className="kidney-profile-form"
      onInvalidCapture={(e) => {
        const panel = (e.target as HTMLElement).closest('details');
        if (panel) panel.open = true;
      }}
      onChange={() => {
        setSaved(false);
        setDirty(true);
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (saving) return;
        const f = new FormData(e.currentTarget);
        setError('');
        setSaving(true);
        setSaved(false);
        try {
          await save({
            name: String(f.get('name')).trim(),
            timezone: String(f.get('timezone')).trim(),
            preferredLanguage: String(f.get('language')).trim(),
            dateOfBirth: f.get('dob') ? String(f.get('dob')) : null,
            medicalHistory: String(f.get('history')),
            prescribedFluidTargetMl: f.get('target') ? Number(f.get('target')) : null,
          });
          setSaved(true);
          setDirty(false);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setSaving(false);
        }
      }}
    >
      <fieldset disabled={saving} className="stitch-profile-fields">
        <section className="stitch-profile-target">
          <label>
            Clinician-prescribed fluid target (ml)
            <div className="stitch-inline-quantity">
              <input
                name="target"
                aria-label="Clinician-prescribed fluid target (ml)"
                type="number"
                min="1"
                step="any"
                placeholder="Not set"
                defaultValue={profile.prescribedFluidTargetMl ?? ''}
                aria-describedby="profile-target-help"
              />
              <span>mL / day</span>
            </div>
          </label>
          <p id="profile-target-help" className="kidney-profile-help">
            Only add a target if your clinician has prescribed one.
          </p>
        </section>
        <section className="exact-profile-markers">
          <div>
            <span>Daily markers on Home</span>
            <small>5 active</small>
          </div>
          <div className="exact-marker-chips">
            {['Fluid', 'BP', 'Urine', 'Symptoms', 'Labs'].map((marker) => (
              <span key={marker}>{marker}</span>
            ))}
          </div>
        </section>
        <section className="stitch-profile-timezone">
          <label>
            Time zone
            <input
              name="timezone"
              required
              defaultValue={profile.timezone}
              list="profile-timezones"
            />
          </label>
          <datalist id="profile-timezones">
            {Array.from(
              new Set([
                profile.timezone,
                Intl.DateTimeFormat().resolvedOptions().timeZone,
                'UTC',
                'Asia/Kolkata',
                'America/New_York',
                'Europe/London',
              ]),
            ).map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
        </section>
        <button
          type="button"
          className="stitch-profile-document-link"
          onClick={onDocuments}
        >
          <span>
            <small>Documents &amp; reports</small>
            <strong>Lab PDFs &amp; prescriptions</strong>
          </span>
          <ChevronRight size={18} />
        </button>
        <section className="exact-medical-background">
          <label>
            Kidney health history <span>· optional</span>
            <textarea
              name="history"
              maxLength={4000}
              rows={2}
              placeholder="Medical background you want to keep in context"
              defaultValue={profile.medicalHistory}
            />
          </label>
        </section>
        <details className="stitch-profile-personal">
          <summary>Advanced care preferences</summary>
          <label>
            Your name
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              defaultValue={profile.name}
            />
          </label>
          <label>
            Date of birth <span>· optional</span>
            <input
              name="dob"
              type="date"
              autoComplete="bday"
              defaultValue={profile.dateOfBirth || ''}
            />
          </label>
          <label>
            Language
            <input
              name="language"
              required
              maxLength={60}
              defaultValue={profile.preferredLanguage}
            />
          </label>
        </details>
      </fieldset>
      {error && (
        <p className="kidney-profile-error" role="alert">
          {error}
        </p>
      )}
      <div className="kidney-profile-save-area">
        {
          <button type="submit" disabled={saving} className="kidney-profile-save">
            <Check size={17} />
            {saving ? 'Saving…' : 'Save my profile'}
          </button>
        }
        <span role="status">
          {saving
            ? 'Saving your details…'
            : saved
              ? 'Your changes are saved.'
              : dirty
                ? 'You have unsaved changes.'
                : ''}
        </span>
      </div>
    </form>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthGate>
      {window.location.pathname === '/knowledge' ? <KnowledgeStudio /> : <App />}
    </AuthGate>
  </React.StrictMode>,
);
