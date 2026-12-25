import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import {
  kinds,
  dateKey,
  type Kind,
  type HealthRecord,
  type Profile,
} from '../../../packages/shared/src';
import { auth, conversationStorageKey, geminiConsentStorageKey } from './auth/firebase';
import { HomeScreen } from './features/home/HomeScreen';
import { profileDefaults } from './features/profile/defaults';
import type { Period } from './features/records/PeriodFilter';
import {
  recordDateRange,
  type DateRange,
  type RecordPeriod,
} from './features/records/record-dates';
import { api, allRecords } from './features/records/client';
import { LogModal } from './features/records/LogModal';
import { AskBeanPage } from './pages/AskBeanPage';
import { LogsPage } from './pages/LogsPage';
import { DocumentsPage, MedicinesPage, ReportsPage } from './pages/MedicalPages';
import { ProfilePage } from './pages/ProfilePage';
import { RecordsPage } from './pages/RecordsPage';
import { paths, usePageLocation } from './pages/navigation';
import { MainNavigation } from './ui/MainNavigation';

const userProfileDefaults = (saved: Partial<Profile> | null = null) =>
  profileDefaults(
    saved,
    auth?.currentUser ?? null,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );

export function App() {
  const { path, search, navigate } = usePageLocation();
  const screen =
    path === paths.logs
      ? 'logs'
      : path === paths.records || path === paths.documents || path === paths.reports
        ? 'records'
        : path === paths.agent
          ? 'agent'
          : path === paths.medicines
            ? 'medicines'
            : path === paths.profile
              ? 'profile'
              : 'home';
  const [recordView, setRecordView] = useState<'analytics' | 'history'>('analytics');
  const [labMarker, setLabMarker] = useState('');
  const [highlightedLab, setHighlightedLab] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(() => userProfileDefaults()),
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
    [period, setPeriod] = useState<RecordPeriod>('Week'),
    [customRange, setCustomRange] = useState<DateRange | null>(null),
    [logPeriod, setLogPeriod] = useState<Period>('Week'),
    [toast, setToast] = useState('');

  useEffect(() => {
    if (highlightedLab && path === paths.records)
      document
        .getElementById('lab-record-' + highlightedLab)
        ?.scrollIntoView({ block: 'center' });
  }, [highlightedLab, path, loading]);

  useEffect(() => {
    setModal(null);
  }, [path]);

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
  function showReport(id: string | null) {
    navigate(
      id ? paths.reports + '?' + new URLSearchParams({ report: id }) : paths.reports,
    );
  }

  async function remove(kind: Kind, record: HealthRecord) {
    const logs = kind === 'logs';
    if (
      !confirm(
        logs
          ? 'Delete this log entry? This cannot be undone.'
          : 'Delete this entry? This cannot be undone.',
      )
    )
      return;
    try {
      await api(kind + '/' + record.id, { method: 'DELETE' });
      setToast(logs ? 'Log entry deleted' : 'Entry deleted');
      void refresh();
    } catch (error) {
      setError((error as Error).message);
    }
  }

  const medicalProps = {
    timezone: profile.timezone,
    onAskBean: () => navigate(paths.agent),
    onChanged: () => void refresh(),
    onOpenLabs: showReport,
  };
  const backToRecords = () => navigate(paths.records);
  return (
    <div
      data-testid="mobile-app"
      data-screen={screen}
      className={`
  kidney-app max-w-[430px] min-h-[100dvh] [margin:auto] bg-[#fafbf7] relative
  overflow-x-clip shadow-[0_0_70px_#34473709] w-full
`}
    >
      <main className="kidney-main [padding:9px_24px_110px] max-[360px]:px-[18px]">
        {screen === 'home' && (
          <HomeScreen
            profile={profile}
            rows={rows}
            loading={loading}
            onLog={open}
            onBean={medicalProps.onAskBean}
            onMedicines={() => navigate(paths.medicines)}
            onRecords={(kind, marker) => {
              if (kind === 'logs') {
                navigate(paths.logs);
                return;
              }
              if (kind) setCategory(kind);
              if (kind === 'labs') setLabMarker(marker ?? '');
              backToRecords();
            }}
          />
        )}
        {screen === 'records' && path === paths.documents && (
          <DocumentsPage {...medicalProps} onBack={backToRecords} />
        )}
        {screen === 'records' && path === paths.reports && (
          <ReportsPage
            search={search}
            onReportChange={showReport}
            onChanged={medicalProps.onChanged}
            onBack={backToRecords}
            onLabRecord={(id, reportDate) => {
              const record = rows.labs.find((row) => row.id === id);
              const date = record?.measuredAt ?? reportDate;
              if (date) {
                const day = date.length === 10 ? date : dateKey(date, profile.timezone);
                const range =
                  period === 'Custom'
                    ? customRange
                    : recordDateRange(period, profile.timezone);
                if (!range?.from || !range.to || day < range.from || day > range.to) {
                  setCustomRange({ from: day, to: day });
                  setPeriod('Custom');
                }
              }
              setCategory('labs');
              setLabMarker('');
              setHighlightedLab(id);
              setRecordView('history');
              backToRecords();
            }}
          />
        )}
        {path === paths.records && (
          <RecordsPage
            rows={rows}
            loading={loading}
            timezone={profile.timezone}
            category={category}
            setCategory={setCategory}
            period={period}
            setPeriod={setPeriod}
            customRange={customRange}
            setCustomRange={setCustomRange}
            recordView={recordView}
            setRecordView={setRecordView}
            labMarker={labMarker}
            trackedLabMarkers={profile.dailyLabMarkers}
            setLabMarker={setLabMarker}
            highlightedLab={highlightedLab}
            onLog={open}
            onOpenLogs={() => navigate(paths.logs)}
            onOpenReport={showReport}
            onRemove={(record) => remove(category, record)}
          />
        )}
        {screen === 'logs' && (
          <LogsPage
            rows={rows.logs}
            loading={loading}
            timezone={profile.timezone}
            logPeriod={logPeriod}
            setLogPeriod={setLogPeriod}
            onLog={(record) => open('logs', record)}
            onRemove={(record) => remove('logs', record)}
          />
        )}
        {screen === 'medicines' && <MedicinesPage {...medicalProps} />}
        {screen === 'agent' && (
          <AskBeanPage
            timezone={profile.timezone}
            onExit={() => navigate(paths.home)}
            onRecordsChanged={medicalProps.onChanged}
          />
        )}
        {screen === 'profile' && (
          <ProfilePage
            profile={profile}
            rows={rows}
            loading={loading}
            error={error}
            onDocuments={() => navigate(paths.documents)}
            onSave={async (next) => {
              const saved = await api<Profile>('profile', {
                method: 'PATCH',
                body: JSON.stringify(next),
              });
              setProfile(userProfileDefaults(saved));
            }}
            onDelete={async () => {
              if (
                !confirm(
                  'Permanently delete your profile, records, conversations and original reports?',
                )
              )
                return;
              try {
                await api('profile', { method: 'DELETE' });
                localStorage.removeItem(conversationStorageKey());
                localStorage.removeItem(geminiConsentStorageKey());
                localStorage.removeItem('kanso-conversation');
                window.location.reload();
              } catch (error) {
                setError((error as Error).message);
              }
            }}
          />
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

      <MainNavigation
        active={screen === 'logs' ? 'records' : screen}
        path={path}
        onNavigate={(href) => {
          setError('');
          navigate(href);
        }}
      />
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
