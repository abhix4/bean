import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import {
  checkInNoteLimit,
  factorLength,
  factorLimit,
  moods,
  type HealthRecord,
  type Mood,
} from '../../../../../packages/shared/src';
import { MoodLogSummary, MoodFace } from './MoodFace';
import { GeneralLogFields, generalLogData } from './GeneralLogFields';
import { filterLogs, LogSearch } from './LogSearch';

const suggestions = ['Work', 'Family', 'Sleep', 'Health', 'Finance', 'Relationship'];

function LogHistory({
  rows,
  zone,
  onView,
}: {
  rows: HealthRecord[];
  zone: string;
  onView: (record: HealthRecord) => void;
}) {
  const [search, setSearch] = useState('');
  const results = filterLogs(rows, search);
  return (
    <div className="check-in-history">
      <h2>Log history</h2>
      <LogSearch value={search} onChange={setSearch} autoFocus />
      {!results.length && (
        <p role="status">
          {search ? 'No matching logs.' : 'Your saved logs will appear here.'}
        </p>
      )}
      {results.map((record) => (
        <button key={record.id} onClick={() => onView(record)}>
          {record.checkIn ? (
            <MoodLogSummary record={record} zone={zone} />
          ) : (
            <span className="log-preview">
              <small>
                {new Date(record.measuredAt).toLocaleString(undefined, {
                  timeZone: zone,
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </small>
              <strong>{record.description}</strong>
              {record.notes && <small>{record.notes}</small>}
            </span>
          )}
          <ChevronRight size={18} />
        </button>
      ))}
    </div>
  );
}

export function LogEntryDialog({
  record,
  rows,
  zone,
  close,
  save,
  onView,
}: {
  record: HealthRecord | null;
  rows: HealthRecord[];
  zone: string;
  close: () => void;
  save: (data: unknown, key: string) => Promise<void>;
  onView: (record: HealthRecord) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [moodLog, setMoodLog] = useState(!record || !!record.checkIn);
  const [history, setHistory] = useState(false);
  const [key] = useState(() => crypto.randomUUID());
  const [measuredAt] = useState(() => record?.measuredAt ?? new Date().toISOString());
  const [mood, setMood] = useState<Mood | undefined>(record?.checkIn?.mood);
  const [intensity, setIntensity] = useState(record?.intensity ?? 5);
  const [factors, setFactors] = useState(record?.checkIn?.factors ?? []);
  const [custom, setCustom] = useState<string | null>(null);
  const [notes, setNotes] = useState(record?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const options = [...new Set([...suggestions, ...factors])];
  const back = () => (history ? setHistory(false) : close());

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  function withCustomFactor() {
    const value = custom?.trim();
    if (!value || factors.length === factorLimit) return factors;
    const existing = options.find(
      (option) => option.toLowerCase() === value.toLowerCase(),
    );
    if (existing && factors.includes(existing)) return factors;
    return [...factors, existing ?? value];
  }

  function addFactor() {
    setFactors(withCustomFactor());
    setCustom(null);
  }

  return (
    <dialog
      className="check-in-dialog"
      ref={dialog}
      aria-label={history ? 'Log history' : record ? 'Edit log' : 'New log'}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) back();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) back();
      }}
    >
      <div className="check-in-body">
        <header>
          <button
            type="button"
            aria-label={history ? 'Back to log' : 'Close'}
            disabled={saving}
            onClick={back}
          >
            <ChevronLeft size={20} />
          </button>
          {!history && !record && (
            <div role="group" aria-label="Log type" className="log-types">
              {(['Mood', 'General'] as const).map((type) => (
                <button
                  type="button"
                  key={type}
                  disabled={saving}
                  aria-pressed={moodLog === (type === 'Mood')}
                  onClick={() => {
                    setMoodLog(type === 'Mood');
                    setError('');
                  }}
                >
                  {type}
                </button>
              ))}
            </div>
          )}
          {!history && record && <strong>Edit log</strong>}
          {!history && (
            <button
              type="button"
              aria-label="Search logs"
              disabled={saving}
              onClick={() => setHistory(true)}
            >
              <Search size={19} />
            </button>
          )}
        </header>
        {history && <LogHistory rows={rows} zone={zone} onView={onView} />}
        <form
          hidden={history}
          onSubmit={async (e) => {
            e.preventDefault();
            if ((moodLog && !mood) || saving) return;
            setSaving(true);
            setError('');
            try {
              await save(
                moodLog
                  ? {
                      measuredAt,
                      description: 'Mood log · ' + mood,
                      checkIn: { mood, factors: withCustomFactor() },
                      notes: notes.trim(),
                      intensity,
                    }
                  : generalLogData(new FormData(e.currentTarget), measuredAt),
                key,
              );
              close();
            } catch (err) {
              setError((err as Error).message);
              setSaving(false);
            }
          }}
        >
          <fieldset className="general-log" hidden={moodLog} disabled={saving || moodLog}>
            <GeneralLogFields record={record} measuredAt={measuredAt} />
          </fieldset>
          {moodLog && (
            <>
              <fieldset className="check-in-moods" disabled={saving}>
                <legend>
                  {record ? 'How were you' : 'How are you'}
                  <br />
                  {record ? 'feeling?' : 'feeling today?'}
                </legend>
                <div>
                  {moods.map((value) => (
                    <label key={value}>
                      <input
                        className="sr-only"
                        type="radio"
                        name="mood"
                        checked={mood === value}
                        value={value}
                        required
                        onChange={() => setMood(value)}
                      />
                      <MoodFace mood={value} />
                      {value}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="check-in-intensity">
                <label htmlFor="check-in-rating">How intense is it?</label>
                <div className="check-in-slider">
                  <span
                    aria-hidden="true"
                    style={{ backgroundSize: ((intensity - 1) / 9) * 100 + '% 100%' }}
                  />
                  <input
                    id="check-in-rating"
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={intensity}
                    aria-valuetext={intensity + ' out of 10'}
                    disabled={saving}
                    onChange={(event) => setIntensity(event.target.valueAsNumber)}
                  />
                </div>
                <div className="check-in-scale" aria-hidden="true">
                  <span>Low</span>
                  <span>Mid</span>
                  <span>Extreme</span>
                </div>
              </div>
              <fieldset className="check-in-factors" disabled={saving}>
                <legend>What might be contributing?</legend>
                <div>
                  {options.map((value) => {
                    const selected = factors.includes(value);
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={selected}
                        disabled={!selected && factors.length >= factorLimit}
                        onClick={() =>
                          setFactors(
                            selected
                              ? factors.filter((f) => f !== value)
                              : [...factors, value],
                          )
                        }
                      >
                        {value}
                      </button>
                    );
                  })}
                  {custom === null && factors.length < factorLimit && (
                    <button type="button" onClick={() => setCustom('')}>
                      <Plus size={15} />
                      Add
                    </button>
                  )}
                </div>
                {custom !== null && factors.length < factorLimit && (
                  <div className="check-in-custom">
                    <input
                      autoFocus
                      aria-label="New factor"
                      placeholder="Add a factor"
                      maxLength={factorLength}
                      value={custom}
                      onChange={(event) => setCustom(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          addFactor();
                        }
                      }}
                    />
                    <button type="button" disabled={!custom.trim()} onClick={addFactor}>
                      Done
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel factor"
                      onClick={() => setCustom(null)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                )}
              </fieldset>
              <div className="check-in-notes">
                <label htmlFor="check-in-note">
                  Add a note <span>(optional)</span>
                </label>
                <textarea
                  id="check-in-note"
                  maxLength={checkInNoteLimit}
                  placeholder="Share anything on your mind..."
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  disabled={saving}
                />
                <span>
                  {notes.length}/{checkInNoteLimit}
                </span>
              </div>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="check-in-save" type="submit" disabled={saving}>
            {saving ? 'Saving…' : record ? 'Save changes' : 'Save log'}
          </button>
        </form>
      </div>
    </dialog>
  );
}
