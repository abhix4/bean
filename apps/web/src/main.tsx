import { KnowledgeStudio } from './features/knowledge/KnowledgeStudio';
import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import './stitch-theme.css';
import './stitch-exact.css';
import './ui/search-picker.css';
import { AuthGate } from './auth/AuthGate';
import { App } from './App';
import { pathname, paths } from './pages/navigation';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthGate>{pathname() === paths.knowledge ? <KnowledgeStudio /> : <App />}</AuthGate>
  </React.StrictMode>,
);
