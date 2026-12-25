import { initializeApp } from 'firebase/app';
import { getAuth, browserLocalPersistence, setPersistence } from 'firebase/auth';
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
};
export const firebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId,
);
export const auth = firebaseConfigured ? getAuth(initializeApp(config)) : null;
export const persistenceReady = auth
  ? setPersistence(auth, browserLocalPersistence)
  : Promise.resolve();
export async function authHeaders(): Promise<Record<string, string>> {
  if (!auth?.currentUser) return {};
  return { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` };
}
export function conversationStorageKey() {
  return `bean-conversation:${auth?.currentUser?.uid ?? 'demo'}`;
}

export function geminiConsentStorageKey(userId = auth?.currentUser?.uid ?? 'demo') {
  return `bean-gemini-consent:${userId}`;
}
