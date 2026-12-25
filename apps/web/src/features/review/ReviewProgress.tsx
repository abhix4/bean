import { Check, FileCheck2 } from 'lucide-react';

export function ReviewProgress({
  total,
  reviewed,
  approved,
  saved = false,
}: {
  total: number;
  reviewed: number;
  approved: number;
  saved?: boolean;
}) {
  return (
    <div className="bean-review-progress" role="region" aria-label="Review progress">
      <div className="bean-review-progress-heading">
        <span className="bean-review-progress-icon">
          {saved ? <Check size={20} /> : <FileCheck2 size={20} />}
        </span>
        <div>
          <strong>{saved ? 'Review complete' : 'Review before saving'}</strong>
          <p>
            {saved
              ? 'Your review decisions have been saved.'
              : 'Check the extracted details. Approve what you want to keep.'}
          </p>
        </div>
      </div>
      {!saved && (
        <>
          <progress
            value={reviewed}
            max={Math.max(1, total)}
            aria-label={`${reviewed} of ${total} items reviewed`}
          />
          <div className="bean-review-progress-counts">
            <span>
              <b>
                {reviewed}/{total}
              </b>{' '}
              reviewed
            </span>
            <span>
              <b>{approved}</b> ready to save
            </span>
          </div>
          {approved > 0 && (
            <a className="bean-review-continue" href="#document-review-save">
              Continue to save →
            </a>
          )}
        </>
      )}
    </div>
  );
}
