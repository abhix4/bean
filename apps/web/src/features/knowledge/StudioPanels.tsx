import { useEffect, useState } from 'react';
import { request, post } from '../medical/client';
import type { Registration } from '../../../../../packages/knowledge/src/types';
import { sourceType } from '../../../../../packages/knowledge/src/types';

export type Row = Record<string, unknown>;
export const base = 'admin/knowledge/';
export const rows = (value: unknown): Row[] =>
  Array.isArray(value)
    ? value.filter(
        (row): row is Row => !!row && typeof row === 'object' && !Array.isArray(row),
      )
    : [];
export function Debug({ value }: { value: unknown }) {
  return (
    <details>
      <summary>Debug record</summary>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}
export function Records({ value }: { value: unknown }) {
  const items = rows(value);
  if (!items.length) return <p>No records.</p>;
  const keys = [...new Set(items.flatMap((r) => Object.keys(r)))].filter(
    (k) =>
      ![
        'metadata_json',
        'body_json',
        'report_json',
        'config_json',
        'details_json',
      ].includes(k),
  );
  return (
    <div className="studio-table">
      <table>
        <thead>
          <tr>
            {keys.map((k) => (
              <th key={k}>{k.replaceAll('_', ' ')}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((r, i) => (
            <tr key={String(r.id ?? i)}>
              {keys.map((k) => (
                <td key={k}>
                  {typeof r[k] === 'object' ? (
                    <Debug value={r[k]} />
                  ) : (
                    String(r[k] ?? '—')
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function MetadataFields({
  value,
  onChange,
}: {
  value: Registration;
  onChange: (v: Registration) => void;
}) {
  const fields = [
    'title',
    'publisher',
    'sourceUrl',
    'version',
    'edition',
    'publicationDate',
    'doi',
    'license',
    'licenseUrl',
    'attribution',
  ] as const;
  return (
    <div className="studio-form-grid">
      {fields.map((key) => (
        <label key={key}>
          {(
            {
              sourceUrl: 'Source URL',
              licenseUrl: 'License URL',
              publicationDate: 'Publication date',
              doi: 'DOI',
            } as Record<string, string>
          )[key] || key[0].toUpperCase() + key.slice(1)}
          <input
            type={key === 'publicationDate' ? 'date' : 'text'}
            value={String(value[key] || '')}
            onChange={(e) => onChange({ ...value, [key]: e.target.value || undefined })}
          />
        </label>
      ))}
      <label>
        Authors (one per line)
        <textarea
          value={(value.authors || []).join('\n')}
          onChange={(e) => onChange({ ...value, authors: e.target.value.split('\n') })}
        />
      </label>
      <label>
        Source type
        <select
          value={value.sourceType}
          onChange={(e) =>
            onChange({
              ...value,
              sourceType: e.target.value as Registration['sourceType'],
            })
          }
        >
          {sourceType.options.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Topics (comma separated)
        <input
          value={(value.topics || []).join(',')}
          onChange={(e) =>
            onChange({
              ...value,
              topics: e.target.value
                .split(',')
                .map((v) => v.trim())
                .filter(Boolean),
            })
          }
        />
      </label>
    </div>
  );
}
export function DocumentEditor({
  id,
  onChange,
}: {
  id: string;
  onChange: () => Promise<void>;
}) {
  const [value, setValue] = useState<Registration>(),
    [history, setHistory] = useState<Row>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function load() {
    const [v, h] = await Promise.all([
      request<{ data: Row }>(base + 'documents/' + id),
      request<Row>(base + 'documents/' + id + '/history'),
    ]);
    setValue(JSON.parse(String(v.data.metadata_json)));
    setHistory(h);
  }
  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [id]);
  async function perform(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
      await onChange();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <article>
      <h3>Metadata and version history</h3>
      {error && <p role="alert">{error}</p>}
      {value && (
        <>
          <MetadataFields value={value} onChange={setValue} />
          <button
            disabled={busy}
            onClick={() =>
              void perform(() =>
                request(base + 'documents/' + id + '/metadata', {
                  method: 'PATCH',
                  body: JSON.stringify(value),
                }),
              )
            }
          >
            Save metadata
          </button>
        </>
      )}
      {['draft', 'review', 'archived'].map((state) => (
        <button
          key={state}
          disabled={busy}
          onClick={() =>
            void perform(() =>
              request(base + 'documents/' + id + '/lifecycle', post({ state })),
            )
          }
        >
          {state === 'review'
            ? 'Submit for verified review'
            : state === 'archived'
              ? 'Archive retired version'
              : 'Return to draft'}
        </button>
      ))}
      <h4>Version history</h4>
      <Records value={history?.versions} />
      <h4>Publication reviews</h4>
      <Records value={history?.reviews} />
      <h4>Administrative audit</h4>
      <Records value={history?.audit} />
    </article>
  );
}
