import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import './stitch-theme.css';
import './stitch-exact.css';
import './ui/search-picker.css';
import './ui/app-shell.css';
import { AuthGate } from './auth/AuthGate';
import { PageLoader } from './ui/PageLoader';
import { pathname, paths } from './pages/navigation';

const KnowledgeStudio = lazy(() =>
  import('./features/knowledge/KnowledgeStudio').then(({ KnowledgeStudio }) => ({
    default: KnowledgeStudio,
  })),
);
const Workspace = lazy(() =>
  import('./App').then(({ Workspace }) => ({ default: Workspace })),
);

class LoadBoundary extends React.Component<{ children: React.ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app-error" role="alert">
        Bean could not open this screen. Check your connection and reload.
        <button onClick={() => location.reload()}>Reload Bean</button>
      </main>
    );
  }
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthGate>
      <LoadBoundary>
        <Suspense fallback={<PageLoader label="Loading Bean" />}>
          {pathname() === paths.knowledge ? <KnowledgeStudio /> : <Workspace />}
        </Suspense>
      </LoadBoundary>
    </AuthGate>
  </React.StrictMode>,
);
