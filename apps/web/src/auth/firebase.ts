import { initializeApp } from 'firebase/app';
import {
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserPopupRedirectResolver,
  inMemoryPersistence,
} from 'firebase/auth';
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
};
export const firebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId,
);
export const auth = firebaseConfigured
  ? initializeAuth(initializeApp(config), {
      // Keep existing local sessions and let Firebase migrate older IndexedDB logins.
      persistence: [
        browserLocalPersistence,
        indexedDBLocalPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    })
  : null;
export async function authHeaders(): Promise<Record<string, string>> {
  if (!auth) return {};
  const user = auth.currentUser;
  const token = await user?.getIdToken();
  if (!token || user !== auth.currentUser) throw new Error('Please sign in again.');
  return { Authorization: `Bearer ${token}` };
}
export function conversationStorageKey() {
  return `bean-conversation:${auth?.currentUser?.uid ?? 'demo'}`;
}

export function geminiConsentStorageKey(userId = auth?.currentUser?.uid ?? 'demo') {
  return `bean-gemini-consent:${userId}`;
}
