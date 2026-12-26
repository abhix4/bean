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
import { LogEntryDialog } from './features/logs/LogEntryDialog';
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
import { DocumentsTab, MedicinesPage, ReportsPage } from './pages/MedicalPages';
import { ProfilePage } from './pages/ProfilePage';
import { RecordsPage, type MeasurementView } from './pages/RecordsPage';
import { paths, usePageLocation } from './pages/navigation';
import { PageLoader } from './ui/PageLoader';
import { MainNavigation } from './ui/MainNavigation';

const userProfileDefaults = (saved: Partial<Profile> | null = null) =>
  profileDefaults(
    saved,
    auth?.currentUser ?? null,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );

export function App() {
  const { path, search, navigate, goBack } = usePageLocation();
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
  const [measurementView, setMeasurementView] = useState<MeasurementView>('analytics');
  const [labMarker, setLabMarker] = useState('');
  const [highlightedRecord, setHighlightedRecord] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(() => userProfileDefaults()),
    [rows, setRows] = useState<Record<Kind, HealthRecord[]>>({
      fluids: [],
      urine: [],
      'blood-pressure': [],
      labs: [],
      logs: [],
    }),
    [opening, setOpening] = useState(true),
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
    if (highlightedRecord && (path === paths.records || path === paths.logs))
      document
        .getElementById('lab-record-' + highlightedRecord)
        ?.scrollIntoView({ block: 'center' });
  }, [highlightedRecord, path, loading]);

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
    void refresh().finally(() => setOpening(false));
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
  async function saveEntry(data: unknown, key: string) {
    if (!modal) return;
    await api(modal + (edit ? '/' + edit.id : ''), {
      method: edit ? 'PATCH' : 'POST',
      headers: { 'Idempotency-Key': key },
      body: JSON.stringify(data),
    });
    setToast(
      modal === 'logs'
        ? edit
          ? 'Log updated'
          : 'Log saved'
        : edit
          ? 'Entry updated'
          : 'A little moment, recorded',
    );
    void refresh();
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
          ? 'Delete this log? This cannot be undone.'
          : 'Delete this entry? This cannot be undone.',
      )
    )
      return;
    try {
      await api(kind + '/' + record.id, { method: 'DELETE' });
      setToast(logs ? 'Log deleted' : 'Entry deleted');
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
  function showHistory(kind: Kind, id?: string, date?: string | null, marker = '') {
    setHighlightedRecord(id ?? null);
    if (kind === 'logs') {
      if (date && logPeriod !== 'All') {
        const { from, to } = recordDateRange(logPeriod, profile.timezone);
        const day = dateKey(date, profile.timezone);
        if (day < from || day > to) setLogPeriod('All');
      }
      navigate(paths.logs);
      return;
    }
    if (date) {
      const day = date.length === 10 ? date : dateKey(date, profile.timezone);
      const range =
        period === 'Custom' ? customRange : recordDateRange(period, profile.timezone);
      if (!range?.from || !range.to || day < range.from || day > range.to) {
        setCustomRange({ from: day, to: day });
        setPeriod('Custom');
      }
    }
    setCategory(kind);
    if (kind === 'labs') setLabMarker(marker);
    setMeasurementView('history');
    backToRecords();
  }
  if (opening) return <PageLoader label="Loading Bean" />;
  return (
    <div data-testid="mobile-app" data-screen={screen} className="kidney-app">
      <div key={path} className="page-transition" aria-hidden="true" />
      <main className="kidney-main">
        {screen === 'home' && (
          <HomeScreen
            profile={profile}
            rows={rows}
            loading={loading}
            onLog={open}
            onOpenLogs={() => showHistory('logs')}
            onBean={medicalProps.onAskBean}
            onMedicines={() => navigate(paths.medicines)}
            onHistory={(record) =>
              showHistory(
                record?.kind ?? category,
                record?.id,
                record?.measuredAt,
                record?.marker,
              )
            }
            onRecords={(kind, marker) => {
              setHighlightedRecord(null);
              setMeasurementView('analytics');
              setCategory(kind);
              if (kind === 'labs') setLabMarker(marker ?? '');
              backToRecords();
            }}
          />
        )}
        {screen === 'records' && path === paths.reports && (
          <ReportsPage
            search={search}
            onReportChange={showReport}
            onChanged={medicalProps.onChanged}
            onBack={backToRecords}
            onLabRecord={(id, reportDate) => {
              const record = rows.labs.find((row) => row.id === id);
              showHistory('labs', id, record?.measuredAt ?? reportDate);
            }}
          />
        )}
        {(path === paths.records || path === paths.documents) && (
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
            recordView={path === paths.documents ? 'documents' : measurementView}
            setRecordView={(view) => {
              if (view === 'documents') {
                navigate(paths.documents);
                return;
              }
              setMeasurementView(view);
              if (path === paths.documents) backToRecords();
            }}
            documents={<DocumentsTab {...medicalProps} />}
            labMarker={labMarker}
            trackedLabMarkers={profile.dailyLabMarkers}
            setLabMarker={setLabMarker}
            highlightedRecord={highlightedRecord}
            onLog={open}
            onOpenLogs={() => showHistory('logs')}
            onOpenReport={showReport}
            onRemove={(record) => remove(category, record)}
          />
        )}
        {screen === 'logs' && (
          <LogsPage
            key={highlightedRecord}
            onBack={() => goBack(paths.records)}
            rows={rows.logs}
            highlightedRecord={highlightedRecord}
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
          <div className="app-error" role="alert">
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
          setHighlightedRecord(null);
          navigate(href);
        }}
      />
      {toast && (
        <div className="app-toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
      {modal === 'logs' ? (
        <LogEntryDialog
          record={edit}
          rows={rows.logs}
          zone={profile.timezone}
          close={() => setModal(null)}
          save={saveEntry}
          onView={(record) => {
            setModal(null);
            showHistory('logs', record.id, record.measuredAt);
          }}
        />
      ) : (
        modal && (
          <LogModal
            key={edit?.id ?? 'new'}
            onKindChange={setModal}
            kind={modal}
            record={edit}
            close={() => setModal(null)}
            save={saveEntry}
          />
        )
      )}
    </div>
  );
}
