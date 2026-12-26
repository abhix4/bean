import type { Mood, HealthRecord } from '../../../../../packages/shared/src';
import './logs.css';

const expressions = {
  Excited: (
    <>
      <path d="M8 17c1-4 5-4 6 0m12 0c1-4 5-4 6 0" />
      <path fill="#572d3a" d="M14 22q6-2 12 0c-1 10-11 10-12 0Z" />
      <path fill="#ff8695" stroke="none" d="M16 26q4-3 8 0c-2 4-6 4-8 0Z" />
    </>
  ),
  Happy: <path d="M8 17q3-5 6 0m12 0q3-5 6 0M15 23q5 8 10 0" />,
  Angry: (
    <>
      <path d="m8 11 7 4m10 0 7-4M15 27q5-7 10 0" />
      <path strokeWidth="3" d="M13 17v1m14-1v1" />
    </>
  ),
  Stressed: (
    <>
      <path d="m8 13 5-2m14 0 5 2M13 26q2-3 4-1t3 0q2-2 4 0l2 1" />
      <path strokeWidth="2.7" d="M12 17v1m16-1v1" />
      <path fill="white" stroke="none" d="M30 6q-5 6 0 6t0-6" />
    </>
  ),
  Sad: (
    <>
      <path d="M8 14q4 0 6-4m12 0q2 4 6 4M15 27q5-6 10 0" />
      <path strokeWidth="2.8" d="M13 18v1m14-1v1" />
    </>
  ),
};

export function MoodFace({ mood }: { mood: Mood }) {
  return (
    <svg viewBox="0 0 40 40" className="mood-face" data-mood={mood} aria-hidden="true">
      <g fill="var(--blush)">
        <ellipse cx="9" cy="22" rx="3.6" ry="2.4" />
        <ellipse cx="31" cy="22" rx="3.6" ry="2.4" />
      </g>
      <g
        fill="none"
        stroke="#3f333b"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {expressions[mood]}
      </g>
    </svg>
  );
}

export function MoodLogSummary({ record, zone }: { record: HealthRecord; zone: string }) {
  if (!record.checkIn) return null;
  const { mood, factors } = record.checkIn;
  return (
    <span className="check-in-summary">
      <MoodFace mood={mood} />
      <span>
        <span className="check-in-meta">
          {new Date(record.measuredAt).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: zone,
          })}{' '}
          · <b data-mood={mood}>{mood}</b>
        </span>
        {record.notes && <span className="check-in-note">{record.notes}</span>}
        <span className="check-in-meta">
          {new Date(record.measuredAt).toLocaleTimeString(undefined, {
            hour: 'numeric',
            minute: '2-digit',
            timeZone: zone,
          })}{' '}
          · {record.intensity}/10{factors.length > 0 && ' · ' + factors.join(', ')}
        </span>
      </span>
    </span>
  );
}
