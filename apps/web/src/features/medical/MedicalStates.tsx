import { type ReactNode } from 'react';
import { FileText } from 'lucide-react';

export function Loading({
  state,
}: {
  state: { loading: boolean; error: string; reload: () => void };
}) {
  return (
    <>
      {state.loading && (
        <p role="status" className="bean-medical-muted">
          Loading your records…
        </p>
      )}
      {state.error && (
        <div role="alert" className="bean-medical-error">
          {state.error}
          <button onClick={state.reload}>Try again</button>
        </div>
      )}
    </>
  );
}

export function Pages({
  page,
  setPage,
  hasMore,
}: {
  page: number;
  setPage: (p: number) => void;
  hasMore: boolean;
}) {
  if (page === 1 && !hasMore) return null;
  return (
    <div className="bean-medical-pages">
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>
        Previous
      </button>
      <span>Page {page}</span>
      <button disabled={!hasMore} onClick={() => setPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="bean-medical-empty">
      <FileText size={26} />
      <p>{children}</p>
    </div>
  );
}
