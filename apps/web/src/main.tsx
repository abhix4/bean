import { dailyChart, chartDayLabel } from './features/records/daily-chart';
import { ChatBoundary } from './features/agent/ChatBoundary';
import { BeanMascot } from './ui/BeanMascot';
import type { MedicalView } from './features/medical/MedicalSection';
import { profileDefaults } from './features/profile/defaults';
import { ReportsSection } from './features/reports/ReportsSection';
import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Droplet,
  FlaskConical,
  Heart,
  Home,
  Leaf,
  Plus,
  User,
  Wind,
  X,
  Trash2,
  Pencil,
  Pill,
  Download,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip } from 'recharts';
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
};
const icons = {
  fluids: Droplet,
  urine: Wind,
  'blood-pressure': Heart,
  labs: FlaskConical,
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
  r.amountMl !== undefined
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
const userProfileDefaults = (saved: Partial<Profile> | null = null) =>
  profileDefaults(
    saved,
    auth?.currentUser ?? null,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );

function App() {
  const [medicalView, setMedicalView] = useState<MedicalView | null>(null);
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
    }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [modal, setModal] = useState<Kind | null>(null),
    [edit, setEdit] = useState<HealthRecord | null>(null),
    [category, setCategory] = useState<Kind>('fluids'),
    [period, setPeriod] = useState('Week'),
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
  const today = dateKey(new Date().toISOString(), profile.timezone);
  const daily = (k: Kind) =>
    rows[k].filter((r) => dateKey(r.measuredAt, profile.timezone) === today);
  const water = daily('fluids').reduce((s, r) => s + (r.amountMl || 0), 0);
  const urine = daily('urine');
  const output = urine.filter((r) => r.volumeMl != null);
  const bp = rows['blood-pressure'][0];
  const creat = rows.labs.find((r) => r.marker === 'Creatinine'),
    egfr = rows.labs.find((r) => r.marker === 'eGFR');
  const recent = kinds
    .flatMap((k) => rows[k].map((r) => ({ ...r, kind: k })))
    .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt))
    .slice(0, 4);
  function open(k: Kind, r?: HealthRecord) {
    setEdit(r || null);
    setModal(k);
  }
  return (
    <div
      data-testid="mobile-app"
      className={`
  kidney-app max-w-[430px] min-h-[100dvh] [margin:auto] bg-[#fafbf7] relative
  overflow-x-clip shadow-[0_0_70px_#34473709] w-full
`}
    >
      <main className="kidney-main [padding:9px_24px_110px] max-[360px]:px-[18px]">
        {tab === 'Home' && (
          <>
            <div
              data-ui="page-title"
              className={`
  kidney-home-intro
  [&_h1]:font-[family-name:Manrope,_sans-serif] [&_h1]:text-[length:var(--type-display)]
  [&_h1]:tracking-[-1.6px] [&_h1]:font-[500] [&_h1]:leading-[1.2]
  [&_h1]:[margin:14px_0_12px] [&_p]:text-[length:var(--type-label)] [&_p]:text-[#869086]
  max-[360px]:[&_h1]:text-[length:var(--type-display)]
`}
            >
              <div
                data-ui="eyebrow"
                className="text-[length:var(--type-label)] tracking-[1.55px] font-[650] text-[#7d897e]"
              >
                {new Date()
                  .toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })
                  .toUpperCase()}
              </div>
              <h1>
                Hey, {profile.name.split(' ')[0]}! <span aria-hidden="true">👋</span>
              </h1>
              <p>Small, consistent habits for healthier kidneys.</p>
              <span className="bean-home-mascot">
                <BeanMascot size={52} />
              </span>
            </div>
            <div className="flex items-center gap-[7px] text-[length:var(--type-label)] text-[#8a9388] [margin:23px_0_17px]">
              <span className="h-[5px] w-[5px] bg-[#7d997b] rounded-full" />
              Your daily space for kidney health{' '}
              {!auth?.currentUser && (
                <span
                  className={`
  ml-[auto] text-[length:var(--type-label)] tracking-[1px] [border:1px_solid_#dfe5d8] [padding:3px_5px]
  rounded-[4px] text-[#7a8a70]
`}
                >
                  DEMO
                </span>
              )}
            </div>
            <section className="kidney-water-card bg-[#edf2e9] [border:1px_solid_#e2e9dc] rounded-[18px] [padding:19px_19px_0] overflow-hidden">
              <div
                className={`
  flex justify-between items-center [&_>_span:first-child]:flex
  [&_>_span:first-child]:gap-[7px] [&_>_span:first-child]:items-center
  [&_>_span:first-child]:text-[length:var(--type-label)] [&_>_span:first-child]:font-[550]
  [&_>_span:first-child]:text-[#55715a]
`}
              >
                <span>
                  <Droplet size={18} />
                  Today’s fluid intake
                </span>
                <span className="text-[length:var(--type-label)] tracking-[1px] text-[#83917d]">
                  TODAY
                </span>
              </div>
              <div
                className={`
  flex justify-between items-center [padding:17px_0_20px] [&_p]:text-[length:var(--type-label)]
  [&_p]:text-[#85927f] [&_p]:mt-[7px]
`}
              >
                <div>
                  <div
                    className={`
  font-[family-name:Manrope] text-[length:var(--type-display)] tracking-[-1px] leading-[1.15]
  [&_span]:font-[family-name:DM_Sans] [&_span]:text-[length:var(--type-label)] [&_span]:text-[#85927f]
  [&_span]:tracking-[0]
`}
                  >
                    {daily('fluids').length ? water.toLocaleString() : '—'}
                    <span> ml</span>
                  </div>
                  <p>
                    {daily('fluids').length
                      ? `Across ${daily('fluids').length} entries`
                      : 'Your first sip starts here'}
                  </p>
                </div>
                <div
                  className={`
  w-[79px] h-[79px] [border:1px_solid_#d6e2d0] grid place-items-center rounded-full
  bg-[#e3ecdd] text-[#769574] relative mr-[4px]
`}
                >
                  <Droplet size={48} strokeWidth={1.3} />
                  <span className="absolute w-[52px] h-[8px] bottom-[9px] [border:1px_solid_#76957433] rounded-full" />
                </div>
              </div>
              <div
                className={`
  [border-top:1px_solid_#dce5d6] [padding:12px_0] flex items-center justify-between
  gap-[8px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#8a9683] [&_button]:bg-[#5c785b]
  [&_button]:rounded-[7px] [&_button]:text-white [&_button]:[padding:8px_10px]
  [&_button]:flex [&_button]:items-center [&_button]:gap-[4px]
  [&_button]:text-[length:var(--type-label)] [&_button]:whitespace-nowrap
  max-[360px]:[&>span]:text-[length:var(--type-label)]
`}
              >
                <span>
                  {profile.prescribedFluidTargetMl
                    ? `Your prescribed target: ${profile.prescribedFluidTargetMl} ml`
                    : 'Every entry helps tell your story.'}
                </span>
                <button
                  className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
                  onClick={() => open('fluids')}
                >
                  <Plus size={16} />
                  Log water
                </button>
              </div>
            </section>
            <div
              data-ui="section-heading"
              className={`
  flex items-center justify-between [margin:26px_0_14px] gap-[10px]
  [&_h2]:font-[family-name:Manrope] [&_h2]:text-[length:var(--type-label)] [&_h2]:font-[700]
  [&_h2]:tracking-[-0.3px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#96a08f]
`}
            >
              <h2>Your daily snapshot</h2>
              <span>One step at a time</span>
            </div>
            <div className="grid grid-cols-[1fr_1fr] gap-[12px]">
              <div className="kidney-stat-card bg-white [border:1px_solid_#e9ece4] rounded-[14px] [padding:16px_14px] flex flex-col items-start">
                <span
                  data-ui="metric-icon"
                  className="w-[32px] h-[32px] rounded-[10px] grid place-items-center mb-[12px] bg-[#edf2f4] text-[#8099a4]"
                >
                  <Wind size={19} />
                </span>
                <span className="text-[length:var(--type-label)] text-[#879084]">
                  Urination
                </span>
                <div
                  className={`
  font-[family-name:Manrope] text-[length:var(--type-title)] font-[550] [margin:8px_0] leading-[1]
  [&_small]:font-[family-name:DM_Sans] [&_small]:text-[length:var(--type-label)] [&_small]:font-[400]
  [&_small]:text-[#96a08f]
`}
                >
                  {urine.length || '—'} <small>{urine.length ? 'times today' : ''}</small>
                </div>
                <span className="text-[length:var(--type-label)] text-[#9aa294]">
                  {output.length
                    ? `${output.reduce((s, r) => s + r.volumeMl!, 0)} ml recorded output`
                    : 'No volume recorded'}
                </span>
              </div>
              <div className="kidney-stat-card bg-white [border:1px_solid_#e9ece4] rounded-[14px] [padding:16px_14px] flex flex-col items-start">
                <span
                  data-ui="metric-icon"
                  className="w-[32px] h-[32px] rounded-[10px] grid place-items-center mb-[12px] bg-[#f8eeeb] text-[#b2877d]"
                >
                  <Heart size={19} />
                </span>
                <span className="text-[length:var(--type-label)] text-[#879084]">
                  Blood pressure
                </span>
                <div
                  className={`
  font-[family-name:Manrope] text-[length:var(--type-title)] font-[550] [margin:8px_0] leading-[1]
  [&_small]:font-[family-name:DM_Sans] [&_small]:text-[length:var(--type-label)] [&_small]:font-[400]
  [&_small]:text-[#96a08f]
`}
                >
                  {bp ? `${bp.systolic}/${bp.diastolic}` : '—'}{' '}
                  <small>{bp ? 'mmHg' : ''}</small>
                </div>
                <span className="text-[length:var(--type-label)] text-[#9aa294]">
                  {bp ? new Date(bp.measuredAt).toLocaleDateString() : 'No reading yet'}
                </span>
              </div>
            </div>
            <div
              className={`
  flex! items-center! gap-[12px]! [padding:17px_1px_16px]!
  [border-bottom:1px_solid_#e8ebe2]! mt-[7px]! cursor-pointer!
  [&_[data-ui=metric-icon]]:[margin:0]! [&_>_div]:flex-1! [&_>_svg]:text-[#9aa58f]!
`}
              onClick={() => {
                setCategory('labs');
                setPeriod('All');
                setReportsOpen(false);
                setTab('Records');
              }}
            >
              <span
                data-ui="metric-icon"
                className="w-[32px] h-[32px] rounded-[10px] grid place-items-center mb-[12px] bg-[#f6f2e8] text-[#ac9971]"
              >
                <FlaskConical size={19} />
              </span>
              <div>
                <span className="text-[length:var(--type-label)] text-[#879084]">
                  Latest lab results
                </span>
                <div
                  className={`
  flex gap-[17px] text-[length:var(--type-label)] mt-[5px] text-[#8c9588] [&_b]:font-[500]
  [&_b]:text-[#485740] [&_b]:ml-[5px] max-[360px]:gap-[8px]
`}
                >
                  <span>
                    Creatinine <b>{creat ? `${creat.value} ${creat.unit}` : '—'}</b>
                  </span>
                  <span>
                    eGFR <b>{egfr ? `${egfr.value} ${egfr.unit}` : '—'}</b>
                  </span>
                </div>
              </div>
              <ChevronRight size={17} />
            </div>
            <div
              data-ui="section-heading"
              className={`
  flex items-center justify-between [margin:26px_0_14px] gap-[10px]
  [&_h2]:font-[family-name:Manrope] [&_h2]:text-[length:var(--type-label)] [&_h2]:font-[700]
  [&_h2]:tracking-[-0.3px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#96a08f]
`}
            >
              <h2>A moment to log</h2>
            </div>
            <div
              className={`
  grid grid-cols-[repeat(4,_1fr)] gap-[7px] [&_button]:text-[length:var(--type-label)]
  [&_button]:text-[#7f897b] [&_button]:flex [&_button]:flex-col
  [&_button]:items-center [&_button]:gap-[9px] [&_button_>_span]:relative
  [&_button_>_span]:w-[52px] [&_button_>_span]:h-[49px] [&_button_>_span]:grid
  [&_button_>_span]:place-items-center [&_button_>_span]:[border:1px_solid_#e4e9de]
  [&_button_>_span]:bg-[#f2f5ed] [&_button_>_span]:rounded-[14px]
  [&_button_>_span]:text-[#71856a] [&_[data-ui=plus]]:absolute
  [&_[data-ui=plus]]:bottom-[9px] [&_[data-ui=plus]]:right-[9px]
  [&_[data-ui=plus]]:bg-[#f2f5ed] [&_[data-ui=plus]]:rounded-full
  [&_[data-ui=plus]]:stroke-[3]
`}
            >
              {kinds.map((k) => {
                const Icon = icons[k];
                return (
                  <button
                    className={`
  kidney-quick-log
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
                    key={k}
                    onClick={() => open(k)}
                  >
                    <span>
                      <Icon size={21} />
                      <Plus data-ui="plus" className="" size={11} />
                    </span>
                    {k === 'fluids'
                      ? 'Water'
                      : k === 'urine'
                        ? 'Urination'
                        : k === 'labs'
                          ? 'Lab result'
                          : 'Blood pressure'}
                  </button>
                );
              })}
            </div>
            <button
              className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait kidney-agent-promo mt-[27px]! w-full! [padding:20px_15px]! bg-[#f0f1e7]!
  [border:1px_solid_#e8e9dc]! rounded-[15px]! flex! gap-[12px]! items-start!
  text-left! [&_[data-ui=eyebrow]]:text-[length:var(--type-label)]!
  [&_[data-ui=eyebrow]]:tracking-[1.1px]! [&_[data-ui=eyebrow]]:text-[#9c9e85]!
  [&_h3]:font-[family-name:Manrope]! [&_h3]:text-[length:var(--type-label)]! [&_h3]:font-[650]!
  [&_h3]:[margin:7px_0]! [&_p]:text-[length:var(--type-label)]! [&_p]:text-[#999c88]!
`}
              onClick={() => setTab('Agent')}
            >
              <span className="text-[#879274] mt-[3px]">
                <BeanMascot size={32} />
              </span>
              <div>
                <span
                  data-ui="eyebrow"
                  className="text-[length:var(--type-label)] tracking-[1.55px] font-[650] text-[#7d897e]"
                >
                  A LITTLE SUPPORT, ALWAYS
                </span>
                <h3>Your health, in conversation.</h3>
                <p>Log a moment. Ask a question. Find clarity.</p>
                <span className="flex items-center gap-[8px] text-[length:var(--type-label)] text-[#657957] mt-[15px] font-[550]">
                  Talk to your companion <ArrowRight size={15} />
                </span>
              </div>
            </button>
            <div
              data-ui="section-heading"
              className={`
  flex items-center justify-between [margin:26px_0_14px] gap-[10px]
  [&_h2]:font-[family-name:Manrope] [&_h2]:text-[length:var(--type-label)] [&_h2]:font-[700]
  [&_h2]:tracking-[-0.3px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#96a08f]
`}
            >
              <h2>Recent activity</h2>
              <button
                className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait flex items-center gap-[4px] text-[length:var(--type-label)] text-[#7a8c6f]
  [padding:5px_0]
`}
                onClick={() => setTab('Records')}
              >
                View all <ArrowUpRight size={13} />
              </button>
            </div>
            {loading ? (
              <p className="[padding:25px] text-[#929d87] text-[length:var(--type-label)]">
                Gathering your day…
              </p>
            ) : recent.length ? (
              recent.map((r) => {
                const Icon = icons[r.kind];
                return (
                  <div
                    className={`
  flex items-center gap-[11px] [padding:12px_0] [border-bottom:1px_solid_#eef0e8]
  [&_div]:flex-1 [&_div]:flex [&_div]:flex-col [&_div]:gap-[4px] [&_b]:text-[length:var(--type-label)]
  [&_b]:font-[500] [&_div_span]:text-[length:var(--type-label)] [&_div_span]:text-[#929a8c]
  [&_time]:text-[length:var(--type-label)] [&_time]:text-[#929a8c]
`}
                    key={r.id}
                  >
                    <span className="w-[32px] h-[32px] rounded-[10px] bg-[#eef3e9] text-[#819776] grid place-items-center">
                      <Icon size={18} />
                    </span>
                    <div>
                      <b>{r.marker || labels[r.kind]}</b>
                      <span>{display(r)}</span>
                    </div>
                    <time>{time(r.measuredAt)}</time>
                  </div>
                );
              })
            ) : (
              <div
                className={`
  text-center [padding:28px_8px] text-[#92a184] [&_>_svg]:[margin:auto_auto_10px]
  [&_p]:text-[length:var(--type-label)] [&_p]:text-[#7e8977] [&_p]:leading-[1.8] [&_span]:block
  [&_span]:text-[length:var(--type-label)] [&_span]:mt-[3px] [&_span]:text-[#a0a794] [&_h3]:text-[length:var(--type-label)]
  [&_h3]:[margin:10px_0]
`}
              >
                <Leaf size={24} />
                <p>A fresh start for your records.</p>
                <span>Your first entry will appear here.</span>
              </div>
            )}
            <p className="flex gap-[5px] justify-center mt-[27px] text-[length:var(--type-label)] text-[#a7ae9b]">
              <Leaf size={12} />
              Small moments. A clearer picture.
            </p>
          </>
        )}
        {tab === 'Records' && (
          <>
            <header className="bean-records-heading">
              <h1>My records</h1>
              <p>Your health, in one place.</p>
            </header>
            <div className="bean-records-navigation">
              <div className="bean-records-tabs" aria-label="Records sections">
                <button
                  aria-pressed={!medicalView && !reportsOpen}
                  onClick={() => {
                    setMedicalView(null);
                    setReportsOpen(false);
                  }}
                >
                  Measurements
                </button>
                <button
                  aria-pressed={
                    medicalView === 'documents' ||
                    medicalView === 'prescriptions' ||
                    reportsOpen
                  }
                  onClick={() => {
                    setMedicalView('documents');
                    setReportsOpen(false);
                  }}
                >
                  Documents
                </button>
              </div>
              {!medicalView && !reportsOpen && (
                <div className="bean-measurement-types" aria-label="Measurement types">
                  {kinds.map((k) => {
                    const Icon = icons[k];
                    return (
                      <button
                        key={k}
                        aria-pressed={category === k}
                        onClick={() => {
                          setCategory(k);
                          if (k === 'labs') setPeriod('All');
                        }}
                      >
                        <Icon size={16} />
                        {labels[k]}
                      </button>
                    );
                  })}
                </div>
              )}
              <details className="bean-records-more" hidden>
                <summary>More records</summary>
                <div>
                  {(
                    [
                      ['prescriptions', 'Prescriptions'],
                      ['care', 'Tests & visits'],
                      ['timeline', 'Timeline'],
                    ] as const
                  ).map(([view, title]) => (
                    <button
                      key={view}
                      onClick={(e) => {
                        setMedicalView(view);
                        setReportsOpen(false);
                        e.currentTarget.closest('details')?.removeAttribute('open');
                      }}
                    >
                      {title}
                    </button>
                  ))}
                  <button
                    onClick={(e) => {
                      setMedicalView(null);
                      setInitialReportId(null);
                      setReportsOpen(true);
                      e.currentTarget.closest('details')?.removeAttribute('open');
                    }}
                  >
                    Reports
                  </button>
                </div>
              </details>
            </div>
            {medicalView ? (
              <React.Suspense fallback={<p role="status">Loading medical records…</p>}>
                <MedicalSection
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
                }}
              />
            ) : (
              <>
                <div
                  data-ui="section-heading"
                  className={`
  flex items-center justify-between [margin:26px_0_14px] gap-[10px]
  [&_h2]:font-[family-name:Manrope] [&_h2]:text-[length:var(--type-label)] [&_h2]:font-[700]
  [&_h2]:tracking-[-0.3px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#96a08f]
`}
                >
                  <h2>{labels[category]}</h2>
                  <button
                    className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait flex items-center gap-[4px] bg-[#607e5c] text-white
  text-[length:var(--type-label)] [padding:8px_10px] rounded-[8px]
`}
                    onClick={() => open(category)}
                  >
                    <Plus size={15} />
                    Add entry
                  </button>
                </div>
                <div
                  className={`
  [&_[data-selected=true]]:bg-[#e7eee0] [&_[data-selected=true]]:text-[#536f48]
  bg-[#eff2e9] flex [padding:4px] rounded-[10px] mb-[18px] [&_button]:flex-1
  [&_button]:rounded-[7px] [&_button]:[padding:8px] [&_button]:text-[length:var(--type-label)]
  [&_[data-selected=true]]:bg-white
  [&_[data-selected=true]]:shadow-[0_1px_4px_#00000008]
`}
                >
                  {['Day', 'Week', 'Month', 'All'].map((p) => (
                    <button
                      className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait
`}
                      data-selected={period === p}
                      onClick={() => setPeriod(p)}
                      key={p}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                {category === 'labs' && (
                  <p className="mb-[14px] text-[length:var(--type-label)] leading-[1.8] text-[#8a9681]">
                    Your saved lab measurements. Add a report in Documents to include
                    more.
                  </p>
                )}
                <RecordList
                  key={category}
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
          </>
        )}
        {tab === 'Medicines' && (
          <>
            <header className="bean-records-heading">
              <h1>Medicines</h1>
              <p>Your medicines, dose times, and daily tracking.</p>
            </header>
            <React.Suspense fallback={<p role="status">Loading medicines…</p>}>
              <MedicalSection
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
              <p>Your details and preferences.</p>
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
            data-active={tab === name}
            data-bean={name === 'Agent'}
            aria-label={name === 'Agent' ? 'Bean' : undefined}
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
            {name !== 'Agent' && name}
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
          kind={modal}
          record={edit}
          close={() => setModal(null)}
          save={async (data, key) => {
            await api(modal + (edit ? '/' + edit.id : ''), {
              method: edit ? 'PATCH' : 'POST',
              headers: { 'Idempotency-Key': key },
              body: JSON.stringify(data),
            });
            setModal(null);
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
  edit,
  remove,
  loading = false,
  highlightedId,
  onOpenReport,
  onShowAll,
  zone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: {
  rows: HealthRecord[];
  kind: Kind;
  period: string;
  edit: (r: HealthRecord) => void;
  remove: (r: HealthRecord) => Promise<void>;
  zone?: string;
  loading?: boolean;
  highlightedId?: string | null;
  onShowAll?: () => void;
  onOpenReport?: (id: string) => void;
}) {
  const [date, setDate] = useState(''),
    [selectedMarker, setMarker] = useState(''),
    [selectedUnit, setSelectedUnit] = useState(''),
    [selectedSpecimen, setSelectedSpecimen] = useState('');
  const markerOptions = [
    ...new Set([
      ...rows.map((r) => r.marker).filter((m): m is string => !!m),
      ...markers,
    ]),
  ];
  const marker = markerOptions.includes(selectedMarker) ? selectedMarker : '';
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
      (!date || dateKey(r.measuredAt, zone) === date) &&
      (period === 'All' ||
        (dateKey(r.measuredAt, zone) >=
          dateKey(new Date(Date.now() - (days - 1) * 86400000).toISOString(), zone) &&
          dateKey(r.measuredAt, zone) <= dateKey(new Date().toISOString(), zone))),
  );
  const chartRows = kind === 'labs' && !marker ? [] : filtered;
  const units = [...new Set(chartRows.map((r) => r.unit ?? ''))];
  const unit = units.includes(selectedUnit) ? selectedUnit : units[0];
  const unitRows = chartRows.filter((r) => kind !== 'labs' || (r.unit ?? '') === unit);
  const specimens = [...new Set(unitRows.map((r) => r.specimenType ?? ''))];
  const specimen = specimens.includes(selectedSpecimen) ? selectedSpecimen : specimens[0];
  const chart = dailyChart(
    unitRows.filter((r) => kind !== 'labs' || (r.specimenType ?? '') === specimen),
    kind,
    zone,
  );
  return (
    <>
      <label
        className={`
  flex items-center justify-between text-[length:var(--type-label)] text-[#8c9683] mb-[15px]
  [&_input]:w-[155px] [&_input]:[margin:0]
`}
      >
        Filter by date
        <input
          className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      {kind === 'labs' && (
        <label className="block text-[length:var(--type-label)] text-[#64748b] mb-[15px]">
          Biomarker
          <select
            className={`
  block w-full min-w-0 rounded-[9px] border border-[#dfe5d8] bg-white p-[12px]
  text-[#485640] mt-[8px] outline-offset-4
`}
            value={marker}
            aria-label="Biomarker"
            onChange={(e) => {
              setMarker(e.target.value);
              setSelectedUnit('');
            }}
          >
            <option value="">All biomarkers</option>
            {markerOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
      )}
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
      {chart.length > 0 && (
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
          <ResponsiveContainer width="100%" height={150}>
            <AreaChart data={chart}>
              <defs>
                <linearGradient id="sage" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#7b9e89" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#7b9e89" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="day"
                tickFormatter={chartDayLabel}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip />
              <Area
                type="linear"
                dot={{ r: 3 }}
                connectNulls={false}
                dataKey="value"
                stroke="#527e63"
                fill="url(#sage)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      {filtered.length ? (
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
              <b>{r.marker || labels[kind]}</b>
              <strong>{display(r)}</strong>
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
      ) : (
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
              ? 'No measurements match these filters.'
              : 'Your story starts with one entry.'}
          </h3>
          {rows.length ? (
            <>
              <button
                className="mt-[12px] cursor-pointer rounded-[8px] border border-[#dce5d5] px-[12px] py-[9px] text-[length:var(--type-label)] text-[#607756]"
                onClick={() => {
                  setDate('');
                  onShowAll?.();
                }}
              >
                Show all dates
              </button>
              {kind === 'labs' && marker && (
                <button
                  className="mt-[12px] ml-[8px] cursor-pointer rounded-[8px] border border-[#dce5d5] px-[12px] py-[9px] text-[length:var(--type-label)] text-[#607756]"
                  onClick={() => {
                    setMarker('');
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
                ? 'Add a measurement, or review and confirm an uploaded report in Reports.'
                : 'No records in this period. Add a measurement whenever you’re ready.'}
            </p>
          )}
        </div>
      )}
    </>
  );
}
function LogModal({
  kind,
  record,
  close,
  save,
}: {
  kind: Kind;
  record: HealthRecord | null;
  close: () => void;
  save: (data: unknown, key: string) => Promise<void>;
}) {
  const [requestKey] = useState(() => crypto.randomUUID());
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const [selectedMarker, setSelectedMarker] = useState(record?.marker || 'Creatinine');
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
`}
      onClick={close}
    >
      <section
        className={`
  [&_label]:block! [&_label]:text-[length:var(--type-label)]! [&_label]:mb-[18px]! w-full! bg-[#fafbf7]!
  rounded-[24px_24px_0_0]!
  [padding:12px_24px_calc(25px_+_env(safe-area-inset-bottom))]! max-h-[90dvh]!
  overflow-auto! [&_[data-ui=section-heading]]:mt-[18px]! [&_form]:mt-[25px]!
`}
        role="dialog"
        aria-modal="true"
        aria-label={'Log ' + labels[kind]}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-[35px] h-[4px] bg-[#d7ddce] rounded-[3px] [margin:auto]" />
        <div
          data-ui="section-heading"
          className={`
  flex items-center justify-between [margin:26px_0_14px] gap-[10px]
  [&_h2]:font-[family-name:Manrope] [&_h2]:text-[length:var(--type-label)] [&_h2]:font-[700]
  [&_h2]:tracking-[-0.3px] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:text-[#96a08f]
`}
        >
          <h2>
            {record ? 'Edit' : 'Log'} {labels[kind].toLowerCase()}
          </h2>
          <button
            className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait [padding:6px] text-[#8b9981]
`}
            onClick={close}
            aria-label="Close"
          >
            <X size={21} />
          </button>
        </div>
        <p className="text-[#9aa38f] text-[length:var(--type-label)]">
          One small entry. A clearer picture.
        </p>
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
            setSaving(true);
            try {
              await save(data, requestKey);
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
          <label>
            Date & time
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
          {(kind === 'urine' || kind === 'labs') && (
            <label>
              Notes{' '}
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
  save,
}: {
  profile: Profile;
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
      <fieldset disabled={saving}>
        <details
          className="kidney-profile-disclosure"
          aria-labelledby="profile-personal-title"
        >
          <summary>
            <span className="kidney-profile-section-icon">
              <User size={18} />
            </span>
            <div>
              <h2 id="profile-personal-title">Personal details</h2>
              <small>Name, birthday, language &amp; time zone</small>
            </div>
            <ChevronRight className="kidney-profile-chevron" size={18} />
          </summary>
          <div className="kidney-profile-disclosure-content">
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
            <label>
              Time zone
              <input
                name="timezone"
                required
                defaultValue={profile.timezone}
                list="profile-timezones"
                aria-describedby="profile-timezone-help"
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
            <p className="kidney-profile-help" id="profile-timezone-help">
              Used to group your daily measurements.
            </p>
          </div>
        </details>
        <details
          className="kidney-profile-disclosure"
          aria-labelledby="profile-health-title"
        >
          <summary>
            <span className="kidney-profile-section-icon kidney-profile-health-icon">
              <Heart size={18} />
            </span>
            <div>
              <h2 id="profile-health-title">Health context</h2>
              <small>Optional history &amp; prescribed fluid target</small>
            </div>
            <ChevronRight className="kidney-profile-chevron" size={18} />
          </summary>
          <div className="kidney-profile-disclosure-content">
            <label>
              Kidney health history <span>· optional</span>
              <textarea
                name="history"
                maxLength={4000}
                rows={3}
                placeholder="Anything you’d like to keep in context"
                defaultValue={profile.medicalHistory}
              />
            </label>
            <label>
              Clinician-prescribed fluid target (ml)
              <input
                name="target"
                type="number"
                min="1"
                step="any"
                placeholder="e.g. 1500"
                defaultValue={profile.prescribedFluidTargetMl ?? ''}
                aria-describedby="profile-target-help"
              />
            </label>
            <p className="kidney-profile-help" id="profile-target-help">
              Only add a target if your clinician has prescribed one.
            </p>
          </div>
        </details>
      </fieldset>
      {error && (
        <p className="kidney-profile-error" role="alert">
          {error}
        </p>
      )}
      <div className="kidney-profile-save-area">
        {(dirty || saving) && (
          <button type="submit" disabled={saving} className="kidney-profile-save">
            <Check size={17} />
            {saving ? 'Saving…' : 'Save my profile'}
          </button>
        )}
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
      <App />
    </AuthGate>
  </React.StrictMode>,
);
