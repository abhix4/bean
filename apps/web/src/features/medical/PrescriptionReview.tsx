import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { ReviewProgress } from '../review/ReviewProgress';
import { type PrescriptionDetail } from '../../../../../packages/shared/src/medical';
import { data, post, patch } from './client';
import { useLoad, useAction } from './hooks';
import { Loading } from './MedicalStates';
import { OriginalDocument } from './OriginalDocument';
import { label } from './labels';
import { MedicationReview } from './MedicationReview';

export function PrescriptionReview({
  id,
  back,
  onChanged,
}: {
  id: string;
  back: () => void;
  onChanged: () => void;
}) {
  const load = useLoad<{ data: PrescriptionDetail }>('prescriptions/' + id),
    rx = load.result?.data,
    action = useAction(() => {
      load.reload();
      onChanged();
    });
  const [tests, setTests] = useState<number[]>([]),
    [editing, setEditing] = useState<string[]>([]),
    [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'approved'>('all'),
    [followUp, setFollowUp] = useState(false),
    [ack, setAck] = useState(false);
  const reviewKey = rx
    ? rx.id +
      ':' +
      rx.revision +
      ':' +
      rx.items.map((item) => item.revision + ':' + item.reviewStatus).join(',')
    : '';
  useEffect(() => setAck(false), [reviewKey]);
  return (
    <section
      className="stitch-review-sheet stitch-prescription-sheet"
      aria-label="Prescription review"
    >
      <button className="bean-medical-back" onClick={back}>
        <ArrowLeft size={15} />
        Back to records
      </button>
      <Loading state={load} />
      {rx && (
        <>
          <div className="stitch-review-heading">
            <h2>Review prescription</h2>
            <span className="stitch-draft-badge">
              {rx.state === 'confirmed' ? 'Saved' : 'Draft'}
            </span>
          </div>
          <p>
            {rx.metadata.prescriptionDate ?? 'Undated'} ·{' '}
            {rx.metadata.doctorName ?? 'Doctor not recorded'}
          </p>
          <p className="bean-review-intro">
            Check each medicine against the original. Nothing is added until you confirm.
          </p>
          <ReviewProgress
            total={rx.items.length}
            reviewed={rx.items.filter((item) => item.reviewStatus !== 'pending').length}
            approved={rx.items.filter((item) => item.reviewStatus === 'accepted').length}
            saved={rx.state === 'confirmed'}
          />
          {rx.documentId ? (
            <OriginalDocument documentId={rx.documentId} />
          ) : (
            <p>
              Original document deleted. Source excerpts and confirmed history are
              retained.
            </p>
          )}
          <details className="bean-medical-card">
            <summary>Doctor and prescription details</summary>
            <dl>
              {Object.entries(rx.original.metadata)
                .filter(([key]) => key !== 'sourceExcerpt')
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{label(key)}</dt>
                    <dd>
                      {Array.isArray(value)
                        ? value.join('; ')
                        : String(value ?? 'Not recorded')}
                    </dd>
                  </div>
                ))}
            </dl>
            <blockquote>{rx.original.metadata.sourceExcerpt}</blockquote>
            {rx.state === 'draft' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void action.run(async () => {
                    await data(
                      'prescriptions/' + id,
                      patch({
                        revision: rx.revision,
                        corrections: {
                          prescriptionDate: f.get('prescriptionDate') || null,
                          doctorName: f.get('doctorName') || null,
                          followUpDate: f.get('followUpDate') || null,
                          originalInstructions: f.get('originalInstructions') || null,
                        },
                      }),
                    );
                  }, 'Prescription details saved.');
                }}
              >
                <label>
                  Prescription date
                  <input
                    name="prescriptionDate"
                    type="date"
                    defaultValue={rx.metadata.prescriptionDate ?? ''}
                  />
                </label>
                <label>
                  Doctor name
                  <input name="doctorName" defaultValue={rx.metadata.doctorName ?? ''} />
                </label>
                <label>
                  Follow-up date
                  <input
                    name="followUpDate"
                    type="date"
                    defaultValue={rx.metadata.followUpDate ?? ''}
                  />
                </label>
                <label>
                  Prescription instructions
                  <textarea
                    name="originalInstructions"
                    defaultValue={rx.metadata.originalInstructions ?? ''}
                  />
                </label>
                <button disabled={action.busy}>Save prescription details</button>
              </form>
            )}
          </details>
          {!!rx.warnings.length && (
            <details className="bean-medical-card">
              <summary>Other details to check ({rx.warnings.length})</summary>
              {rx.warnings.map((warning, i) => (
                <p key={i}>{warning}</p>
              ))}
            </details>
          )}
          {rx.original.unreadable && (
            <p className="bean-medical-error">
              This document was marked unreadable. Upload a clearer copy before confirming
              records.
            </p>
          )}
          <div className="bean-review-filters" aria-label="Filter medicines">
            {(['all', 'pending', 'approved'] as const).map((value) => (
              <button
                key={value}
                aria-pressed={reviewFilter === value}
                disabled={action.busy || editing.length > 0}
                onClick={() => setReviewFilter(value)}
              >
                {value === 'all'
                  ? 'All medicines'
                  : value === 'pending'
                    ? 'Needs review'
                    : 'Approved'}
                <span>
                  {
                    rx.items.filter(
                      (item) =>
                        value === 'all' ||
                        (value === 'pending'
                          ? item.reviewStatus === 'pending'
                          : item.reviewStatus === 'accepted'),
                    ).length
                  }
                </span>
              </button>
            ))}
          </div>
          {rx.items
            .filter(
              (item) =>
                reviewFilter === 'all' ||
                (reviewFilter === 'pending'
                  ? item.reviewStatus === 'pending'
                  : item.reviewStatus === 'accepted'),
            )
            .map((item) => (
              <div
                key={item.id}
                className="bean-medical-card bean-review-item"
                data-review-state={item.confirmed ? 'saved' : item.reviewStatus}
                data-testid="prescription-item"
              >
                <MedicationReview
                  key={item.id + ':' + item.revision}
                  rx={rx}
                  item={item}
                  onEditing={() => {
                    setEditing((old) =>
                      old.includes(item.id) ? old : [...old, item.id],
                    );
                    setAck(false);
                  }}
                  onSaved={() => {
                    setEditing((old) => old.filter((key) => key !== item.id));
                    load.reload();
                  }}
                />
              </div>
            ))}
          {(!!rx.original.investigations.length || !!rx.metadata.followUpDate) && (
            <details className="bean-medical-card bean-review-extras">
              <summary>Tests & follow-up</summary>
              <div>
                <h3>Recommended tests</h3>
                {!rx.original.investigations.length && (
                  <p>No recommended tests were extracted.</p>
                )}
                {rx.original.investigations.map((test, index) => (
                  <div key={index}>
                    <label className="bean-medical-check">
                      <input
                        type="checkbox"
                        disabled={rx.state !== 'draft'}
                        checked={
                          rx.state === 'confirmed'
                            ? !!rx.confirmation?.investigationIndexes.includes(index)
                            : tests.includes(index)
                        }
                        onChange={(e) => {
                          setTests((current) =>
                            e.target.checked
                              ? [...current, index]
                              : current.filter((v) => v !== index),
                          );
                          setAck(false);
                        }}
                      />
                      {test.originalTestName}
                    </label>
                    <p>
                      {test.recommendedDate ??
                        test.interval ??
                        'No date or interval printed'}
                    </p>
                    <blockquote>
                      Page {test.sourcePage ?? '?'}:{' '}
                      {test.sourceExcerpt ?? 'No evidence extracted'}
                    </blockquote>
                  </div>
                ))}
              </div>
              <div className="bean-medical-card">
                <h3>Follow-up</h3>
                <p>{rx.metadata.followUpDate ?? 'No exact follow-up date recorded.'}</p>
                {rx.metadata.followUpDate && rx.state === 'draft' && (
                  <label className="bean-medical-check">
                    <input
                      type="checkbox"
                      checked={followUp}
                      onChange={(e) => {
                        setFollowUp(e.target.checked);
                        setAck(false);
                      }}
                    />
                    Create the recorded follow-up appointment
                  </label>
                )}
              </div>
            </details>
          )}
          {rx.state === 'draft' ? (
            <div className="bean-review-save" id="document-review-save">
              <div className="bean-review-save-heading">
                <strong>
                  {rx.items.filter((item) => item.reviewStatus === 'accepted').length}{' '}
                  {rx.items.filter((item) => item.reviewStatus === 'accepted').length ===
                  1
                    ? 'medicine'
                    : 'medicines'}{' '}
                  ready to save
                </strong>
                <span>
                  {tests.length} tests{followUp ? ' · 1 follow-up' : ''} selected
                </span>
              </div>
              {!!editing.length && (
                <p role="status">Save your edits before continuing.</p>
              )}
              <label className="bean-medical-check">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                />
                I checked the original and any flagged details. I approve adding these
                records.
              </label>
              <p>
                Only approved medicines and the tests you selected will be added. This
                records your review, not a clinical verification.
              </p>
              <button
                className="bean-medical-primary"
                disabled={
                  action.busy ||
                  editing.length > 0 ||
                  !ack ||
                  rx.original.unreadable ||
                  !rx.documentId ||
                  (!rx.items.some((item) => item.reviewStatus === 'accepted') &&
                    !tests.length &&
                    !followUp)
                }
                onClick={() =>
                  void action.run(async () => {
                    await data(
                      'prescriptions/' + id + '/confirm',
                      post({
                        itemIds: rx.items
                          .filter((item) => item.reviewStatus === 'accepted')
                          .map((item) => item.id),
                        investigationIndexes: tests,
                        confirmFollowUp: followUp,
                        confirm: true,
                        acknowledgeWarnings: true,
                      }),
                    );
                  }, 'Your reviewed records are saved.')
                }
              >
                Save reviewed records
              </button>
            </div>
          ) : (
            <p className="bean-medical-success">
              {rx.state === 'confirmed'
                ? 'Prescription saved. You can find your medicines in Medications.'
                : 'Confirmation is in progress. Refresh to check.'}
            </p>
          )}
          {action.feedback}
        </>
      )}
    </section>
  );
}
