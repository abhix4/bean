import { KnowledgeStudio } from './features/knowledge/KnowledgeStudio';
import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import './stitch-theme.css';
import './stitch-exact.css';
import './ui/search-picker.css';
import './ui/app-shell.css';
import { AuthGate } from './auth/AuthGate';
import { auth } from './auth/firebase';
import { OnboardingGate } from './features/onboarding/OnboardingGate';
import { App } from './App';
import { pathname, paths } from './pages/navigation';

function MainApp() {
  if (pathname() === paths.knowledge) return <KnowledgeStudio />;
  const user = auth?.currentUser;
  return user ? (
    <OnboardingGate identity={user}>
      <App />
    </OnboardingGate>
  ) : (
    <App />
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthGate>
      <MainApp />
    </AuthGate>
  </React.StrictMode>,
);
