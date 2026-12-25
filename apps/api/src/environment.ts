import type { ReportEnvironment } from './services/reports/storage.service';
import type { KnowledgeEnvironment } from './services/knowledge/adapters';

type WorkerBindings = ReportEnvironment &
  KnowledgeEnvironment & {
    DB: D1Database;
    DEMO_MODE?: string;
    FIREBASE_PROJECT_ID?: string;
    AGENT_HISTORY_MESSAGES?: string;
    AGENT_CONTEXT_CHARS?: string;
    AGENT_TIMEOUT_MS?: string;
    AUTH_JWKS_URL?: string;
    AUTH_ISSUER?: string;
    AUTH_AUDIENCE?: string;
  };
export type WorkerEnv = {
  Bindings: WorkerBindings;
  Variables: { userId: string };
};
