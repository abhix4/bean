import { SearchSelect } from '../../ui/SearchPicker';
import { useState } from 'react';
import { FileText, Plus, Search } from 'lucide-react';
import {
  documentTypes,
  type DocumentType,
  type MedicalDocument,
} from '../../../../../packages/shared/src/medical';
import { request, type List } from './client';
import { useAction, useLoad } from './hooks';
import { DocumentDetail } from './DocumentDetail';
import { documentLabel } from './labels';
import { Loading, Empty, Pages } from './MedicalStates';

export function Documents({
  onPrescription,
  onOpenLabs,
}: {
  onPrescription: (id: string) => void;
  onOpenLabs: (id: string) => void;
}) {
  const [page, setPage] = useState(1),
    [selected, setSelected] = useState<string | null>(null),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState('all');
  const list = useLoad<List<MedicalDocument> & { config: { realDataEnabled: boolean } }>(
      'documents?limit=20&page=' + page,
    ),
    action = useAction(list.reload);
  const [file, setFile] = useState<File | null>(null),
    [type, setType] = useState<DocumentType>('unknown'),
    [synthetic, setSynthetic] = useState(false),
    [password, setPassword] = useState('');
  if (selected)
    return (
      <DocumentDetail
        id={selected}
        back={() => {
          setSelected(null);
          list.reload();
        }}
        onPrescription={onPrescription}
        onOpenLabs={onOpenLabs}
      />
    );
  return (
    <>
      <div className="document-intro">
        <div className="exact-upload-intro">
          <FileText size={24} />
          <div>
            <h2>Upload lab report or prescription</h2>
            <p>
              PDF or photo (JPG, PNG). Extracted items stay as drafts until you approve
              them.
            </p>
          </div>
        </div>
        <details className="bean-document-upload">
          <summary>
            <Plus size={16} />
            Add document
          </summary>
          <form
            className="bean-medical-card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!file) return;
              void action.run(async () => {
                const form = new FormData();
                form.set('file', file);
                form.set('dataClass', synthetic ? 'synthetic' : 'real');
                form.set('documentType', type);
                if (password) form.set('password', password);
                try {
                  const result = await request<{
                    data: MedicalDocument;
                    duplicate: boolean;
                  }>('documents', { method: 'POST', body: form });
                  setSelected(result.data.id);
                  setFile(null);
                } finally {
                  setPassword('');
                }
              }, 'Document uploaded.');
            }}
          >
            <h3>Choose a file</h3>
            <p>Upload a PDF or photo. Your file stays private.</p>
            <label>
              Choose medical document
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                required
                disabled={action.busy}
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setPassword('');
                }}
              />
            </label>
            <details>
              <summary>Document options</summary>
              <div>
                Document type
                <SearchSelect
                  label="Document type"
                  value={type}
                  onChange={(value) => setType(value as DocumentType)}
                  options={documentTypes.map((value) => ({
                    value,
                    label: documentLabel(value),
                  }))}
                />
              </div>
              <details>
                <summary>PDF opening password, if required</summary>
                <label>
                  Opening password
                  <input
                    type="password"
                    autoComplete="off"
                    maxLength={1024}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
                <p>
                  Used only to open an authorized document; never saved or sent to the AI
                  provider.
                </p>
              </details>
            </details>
            <label className="bean-medical-check">
              <input
                type="checkbox"
                checked={synthetic}
                onChange={(e) => setSynthetic(e.target.checked)}
              />
              This document contains synthetic data.
            </label>
            {!list.result?.config.realDataEnabled && (
              <small>For this preview, use sample documents only.</small>
            )}
            <button
              className="bean-medical-primary"
              disabled={
                action.busy ||
                !file ||
                (!synthetic && !list.result?.config.realDataEnabled)
              }
            >
              <Plus size={16} />
              {action.busy ? 'Uploading…' : 'Upload document'}
            </button>
            {action.feedback}
          </form>
        </details>
      </div>
      <div className="exact-files-heading">
        <span>Uploaded files</span>
        <span>
          {list.result?.data.length ?? 0}{' '}
          {list.result?.data.length === 1 ? 'file' : 'files'}
          {list.result?.meta.hasMore ? ' on this page' : ''}
        </span>
      </div>
      <label className="stitch-document-search">
        <span className="sr-only">Search documents</span>
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by filename"
        />
      </label>
      <div className="stitch-filter-pills" role="group" aria-label="Document filters">
        {[
          ['all', 'All'],
          ['laboratory_report', 'Lab reports'],
          ['prescription', 'Prescriptions'],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <Loading state={list} />
      {!list.loading &&
        !!list.result?.data.length &&
        !list.result.data.some(
          (doc) =>
            doc.originalFilename.toLowerCase().includes(search.toLowerCase()) &&
            (filter === 'all' || doc.documentType === filter),
        ) && <Empty>No documents match this filter on this page.</Empty>}
      {!list.loading && !list.error && !list.result?.data.length && (
        <Empty>
          No medical documents yet. Upload a prescription or note to get started.
        </Empty>
      )}
      {list.result?.data
        .filter(
          (doc) =>
            doc.originalFilename.toLowerCase().includes(search.toLowerCase()) &&
            (filter === 'all' || doc.documentType === filter),
        )
        .map((doc) => (
          <button
            className="bean-medical-list-card"
            key={doc.id}
            onClick={() => setSelected(doc.id)}
          >
            <FileText size={19} />
            <span>
              <strong>{doc.originalFilename}</strong>
              <small>
                {documentLabel(doc.documentType)}
                {!doc.typeConfirmed && doc.documentType !== 'unknown'
                  ? ' · Suggested'
                  : ''}
                <br />
                {doc.createdAt.slice(0, 10)}
                {doc.prescriptionId
                  ? ' · ' +
                    (doc.reportStatus === 'completed' ? 'Saved' : 'Ready to review')
                  : ''}
              </small>
            </span>
          </button>
        ))}
      {list.result && (
        <Pages page={page} setPage={setPage} hasMore={list.result.meta.hasMore} />
      )}
    </>
  );
}
