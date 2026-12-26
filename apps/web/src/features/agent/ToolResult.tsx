import { SearchSelect } from '../../ui/SearchPicker';
import { useState } from 'react';
import { dailyChart, chartDayLabel } from '../records/daily-chart';
import { MedicationEntryCard } from './MedicationEntryCard';
import { Check, Activity } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, Tooltip } from 'recharts';
import { toolResultSchema } from '../../../../../packages/shared/src/agent';
function value(n: number | null | undefined, unit = '') {
  return n == null ? 'Not recorded' : `${n.toLocaleString()}${unit ? ' ' + unit : ''}`;
}
function RecordValue({
  record,
}: {
  record: {
    amountMl?: number;
    volumeMl?: number | null;
    systolic?: number;
    diastolic?: number;
    marker?: string;
    value?: number;
    unit?: string;
    description?: string;
    intensity?: number | null;
    location?: string | null;
    duration?: string | null;
    sourceType?: string;
  };
}) {
  return (
    <strong>
      {record.description !== undefined
        ? `${record.description}${record.intensity == null ? '' : ` · intensity ${record.intensity}/10`}${record.location ? ` · ${record.location}` : ''}${record.duration ? ` · ${record.duration}` : ''}`
        : record.amountMl !== undefined
          ? value(record.amountMl, 'ml')
          : record.systolic !== undefined
            ? `${record.systolic}/${record.diastolic} mmHg`
            : record.marker
              ? `${record.marker}: ${record.value} ${record.unit}`
              : record.volumeMl != null
                ? value(record.volumeMl, 'ml')
                : 'Urination event recorded'}
      {record.sourceType?.startsWith('report') && (
        <small className="mt-[4px] block text-[length:var(--type-label)] font-normal text-[#8a9681]">
          Imported from a user-reviewed report
          {record.sourceType === 'report_edited' ? ' · edited afterward' : ''}
        </small>
      )}
    </strong>
  );
}
function Chart({
  records,
  lab = false,
  timezone,
}: {
  records: {
    measuredAt: string;
    specimenType?: string | null;
    value?: number;
    systolic?: number;
    diastolic?: number;
  }[];
  lab?: boolean;
  timezone: string;
}) {
  const [selectedSpecimen, setSelectedSpecimen] = useState('');
  const specimens = [...new Set(records.map((record) => record.specimenType ?? ''))];
  const specimen = specimens.includes(selectedSpecimen) ? selectedSpecimen : specimens[0];
  if (!records.length) return null;
  const data = dailyChart(
    records.filter((record) => !lab || (record.specimenType ?? '') === specimen),
    lab ? 'labs' : 'blood-pressure',
    timezone,
  );
  return (
    <div
      className="min-w-0 w-full mt-[10px]"
      aria-label={
        lab
          ? 'Recorded laboratory history chart'
          : 'Recorded blood pressure history chart'
      }
    >
      <small>Latest recorded reading each day · {timezone}</small>
      {lab && specimens.length > 1 && (
        <div>
          Chart specimen
          <SearchSelect
            label="Chart specimen"
            value={specimen}
            onChange={setSelectedSpecimen}
            options={specimens.map((item) => ({
              value: item,
              label: item || 'Not recorded',
            }))}
          />
        </div>
      )}
      <ResponsiveContainer width="100%" height={145}>
        <LineChart data={data}>
          <XAxis
            dataKey="day"
            tickFormatter={chartDayLabel}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip />
          <Line
            type="linear"
            dataKey={lab ? 'value' : 'systolic'}
            stroke="#5c785b"
            strokeWidth={2}
            dot={{ r: 3 }}
            connectNulls={false}
          />
          {!lab && <Line dataKey="diastolic" stroke="#a89076" dot={{ r: 2 }} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function ToolResult({
  output,
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: {
  output: unknown;
  timezone?: string;
}) {
  const parsed = toolResultSchema.safeParse(output);
  if (!parsed.success)
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind="error"
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        This result could not be displayed. Please check Records.
      </div>
    );
  const result = parsed.data;
  if (result.kind === 'medical-evidence')
    return (
      <section className="kidney-chat-source-list" aria-label="Medical sources">
        <p>
          Retrieved passages. Medical claim support has not been independently verified.
        </p>
        {result.passages.map((passage) => {
          const source = passage.contextSource ?? passage.source;
          const pages =
            source.pageStart === source.pageEnd
              ? `Page ${source.pageStart}`
              : `Pages ${source.pageStart}–${source.pageEnd}`;
          return (
            <details key={passage.citationId}>
              <summary>
                {source.title} <small>{pages}</small>
              </summary>
              <p>
                {source.publisher} · Version {source.version}
              </p>
              <blockquote>{passage.content}</blockquote>
              <a href={source.sourceUrl} target="_blank" rel="noopener noreferrer">
                Open original
              </a>
              {passage.independentSources?.map((alternate) => (
                <p key={alternate.chunkId}>
                  <a href={alternate.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {alternate.title}
                  </a>
                  {' · '}
                  {alternate.publisher} · Pages {alternate.pageStart}–{alternate.pageEnd}
                </p>
              ))}
            </details>
          );
        })}
      </section>
    );
  if (result.kind === 'biomarker-trend')
    return (
      <section className="tool-result" aria-label="Recorded biomarker change">
        <p>
          {result.marker} · {result.unit}:{' '}
          {result.difference == null
            ? 'Insufficient comparable measurements'
            : `Recorded change ${result.difference} over ${result.elapsedDays} days`}
        </p>
        {result.records.map((r) => (
          <p key={r.id}>
            {r.measuredAt} · {r.value} {r.unit} · record {r.id}
            {r.reportId
              ? ` · report ${r.reportId}, page ${r.reportPage ?? 'unknown'}`
              : ''}
          </p>
        ))}
        {result.missingInformation.map((reason) => (
          <p key={reason}>{reason}</p>
        ))}
      </section>
    );
  if (result.kind === 'medication-draft') return <MedicationEntryCard draft={result} />;
  if (result.kind === 'medical')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className="bean-medical-tool"
      >
        <div className="bean-medical-tool-title">
          <Activity size={16} />
          {result.title}
        </div>
        {!result.records.length && (
          <p>No confirmed records found. Missing information remains unknown.</p>
        )}
        {result.records.map((record) => (
          <div key={record.id} className="bean-medical-tool-row">
            <strong>{record.title}</strong>
            <p>{record.detail}</p>
            {record.date && <time>{record.date}</time>}
          </div>
        ))}
        {result.hasMore && <small>Page {result.page}. Ask for the next page.</small>}
        {result.view === 'schedule' && (
          <small>Prescribed schedule; actual adherence is recorded separately.</small>
        )}
      </div>
    );
  if (result.kind === 'error' || result.kind === 'clarification')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px] bg-[#fbf3e7]!
  [border-color:#eedfc5]! text-[#9a7b50]!
`}
        role="status"
      >
        {result.message}
      </div>
    );
  if (result.kind === 'log')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          <Check size={16} />
          {result.category === 'logs' ? 'Log saved' : 'Entry saved'}
        </div>
        <RecordValue record={result.record} />
        <span>
          {new Date(result.record.measuredAt).toLocaleDateString()} · View or edit in{' '}
          {result.category === 'logs' ? 'Logs' : 'Records'}
        </span>
      </div>
    );
  if (result.kind === 'fluids')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          Fluid intake · {result.date}
        </div>
        <strong>{value(result.totalMl, 'ml')}</strong>
        <span>{result.entryCount} recorded entries</span>
        {result.comparison && (
          <>
            <span>
              {result.comparison.date}: {value(result.comparison.totalMl, 'ml')}
            </span>
            <span>
              Difference from that date: {value(result.comparison.differenceMl, 'ml')}
            </span>
          </>
        )}
      </div>
    );
  if (result.kind === 'urination')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          Urination · {result.date}
        </div>
        <strong>{value(result.frequency, 'recorded events')}</strong>
        <span>Measured output: {value(result.recordedOutputMl, 'ml')}</span>
      </div>
    );
  if (result.kind === 'latest-blood-pressure')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          Latest blood pressure
        </div>
        {result.record ? (
          <>
            <RecordValue record={result.record} />
            <span>{new Date(result.record.measuredAt).toLocaleDateString()}</span>
          </>
        ) : (
          <span>No reading recorded.</span>
        )}
      </div>
    );
  if (result.kind === 'history')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          <Activity size={15} />
          {result.category === 'logs'
            ? 'Log history'
            : result.category === 'blood-pressure'
              ? 'Blood pressure history'
              : 'Recorded history'}
        </div>
        {!result.records.length && (
          <span>
            {result.category === 'logs'
              ? 'No logs in this range.'
              : 'No measurements in this range.'}
          </span>
        )}
        {result.category === 'blood-pressure' && (
          <Chart records={result.records} timezone={timezone} />
        )}{' '}
        {result.records.slice(0, 8).map((r) => (
          <div
            className={`
  flex justify-between items-center gap-[12px] [padding:7px_0]
  [border-bottom:1px_solid_#e5ebdd] [&_span]:text-[#8a957f] [&_span]:text-[length:var(--type-label)]
  [&_strong]:text-[length:var(--type-label)] [&_strong]:font-[500]
`}
            key={r.id}
          >
            <RecordValue record={r} />
            <span>{new Date(r.measuredAt).toLocaleDateString()}</span>
          </div>
        ))}
        {(result.records.length > 8 || result.hasMore) && (
          <span>Page {result.page}. Ask to see more entries.</span>
        )}
      </div>
    );
  if (result.kind === 'labs')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          Laboratory records
        </div>
        {!result.groups.length && <span>No lab results recorded.</span>}
        {result.hasMore && <span>Page {result.page}. Ask to see older results.</span>}
        {result.groups.map((group) => (
          <div key={group.marker + group.unit}>
            <b className="block [margin:16px_0_6px] text-[length:var(--type-label)]">
              {group.marker} · {group.unit}
            </b>
            <Chart records={group.records} lab timezone={timezone} />
            {group.records.slice(-5).map((r) => (
              <div
                className={`
  flex justify-between items-center gap-[12px] [padding:7px_0]
  [border-bottom:1px_solid_#e5ebdd] [&_span]:text-[#8a957f] [&_span]:text-[length:var(--type-label)]
  [&_strong]:text-[length:var(--type-label)] [&_strong]:font-[500]
`}
                key={r.id}
              >
                <strong>
                  {r.value} {r.unit}
                </strong>
                <span>{new Date(r.measuredAt).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  if (result.kind === 'profile')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          Your recorded profile
        </div>
        <strong>{result.name}</strong>
        <span>
          {result.timezone} · {result.preferredLanguage}
        </span>
        <span>
          Clinician-entered fluid target: {value(result.prescribedFluidTargetMl, 'ml')}
        </span>
        {result.medicalHistory && <p>{result.medicalHistory}</p>}
      </div>
    );
  if (result.kind === 'daily-summary' || result.kind === 'weekly-summary')
    return (
      <div
        data-testid="health-tool-card"
        data-tool-kind={result.kind}
        className={`
  [padding:14px] mt-[12px] [border:1px_solid_#e2e9dc] rounded-[12px] bg-[#f4f7ee]
  whitespace-normal [overflow-wrap:anywhere] text-[length:var(--type-label)] [&_>_strong]:block
  [&_>_strong]:text-[length:var(--type-subtitle)] [&_>_strong]:font-[550] [&_>_span]:block
  [&_>_span]:text-[#8a957f] [&_>_span]:text-[length:var(--type-label)] [&_>_span]:mt-[7px]
`}
      >
        <div className="flex items-center gap-[7px] text-[#657d59] text-[length:var(--type-label)] font-[600] mb-[9px]">
          {result.kind === 'weekly-summary' ? 'Your week' : 'Your day'} ·{' '}
          {result.timezone}
        </div>
        <div
          className={`
  flex justify-between items-center gap-[12px] [padding:7px_0]
  [border-bottom:1px_solid_#e5ebdd] [&_span]:text-[#8a957f] [&_span]:text-[length:var(--type-label)]
  [&_strong]:text-[length:var(--type-label)] [&_strong]:font-[500]
`}
        >
          <span>Fluids</span>
          <strong>{value(result.fluidTotal, 'ml')}</strong>
        </div>
        <div
          className={`
  flex justify-between items-center gap-[12px] [padding:7px_0]
  [border-bottom:1px_solid_#e5ebdd] [&_span]:text-[#8a957f] [&_span]:text-[length:var(--type-label)]
  [&_strong]:text-[length:var(--type-label)] [&_strong]:font-[500]
`}
        >
          <span>Urination</span>
          <strong>{value(result.urinationCount, 'events')}</strong>
        </div>
        <div
          className={`
  flex justify-between items-center gap-[12px] [padding:7px_0]
  [border-bottom:1px_solid_#e5ebdd] [&_span]:text-[#8a957f] [&_span]:text-[length:var(--type-label)]
  [&_strong]:text-[length:var(--type-label)] [&_strong]:font-[500]
`}
        >
          <span>Recorded urine output</span>
          <strong>{value(result.urineOutput, 'ml')}</strong>
        </div>
        {result.days.length > 1 &&
          result.days.map((day) => (
            <div
              className={`
  flex justify-between items-center gap-[12px] [padding:7px_0]
  [border-bottom:1px_solid_#e5ebdd] [&_span]:text-[#8a957f] [&_span]:text-[length:var(--type-label)]
  [&_strong]:text-[length:var(--type-label)] [&_strong]:font-[500]
`}
              key={day.date}
            >
              <span>{day.date}</span>
              <strong>{value(day.fluidTotal, 'ml fluid')}</strong>
            </div>
          ))}
        {result.latestBloodPressure && (
          <div
            className={`
  flex justify-between items-center gap-[12px] [padding:7px_0]
  [border-bottom:1px_solid_#e5ebdd] [&_span]:text-[#8a957f] [&_span]:text-[length:var(--type-label)]
  [&_strong]:text-[length:var(--type-label)] [&_strong]:font-[500]
`}
          >
            <span>Latest BP</span>
            <RecordValue record={result.latestBloodPressure} />
          </div>
        )}
        <span>Recorded data only. Missing measurements stay unknown.</span>
      </div>
    );
  return null;
}
