import { conversationStorageKey, geminiConsentStorageKey } from './firebase';

export function readConversation() {
  try {
    const id = localStorage.getItem(conversationStorageKey());
    if (id && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return id;
  } catch {
    // Storage may be disabled by browser privacy settings.
  }
  return crypto.randomUUID();
}

export function rememberConversation(id: string) {
  try {
    localStorage.setItem(conversationStorageKey(), id);
  } catch {
    // The active chat still works in memory. History is stored on the server.
  }
}

export function clearAccountStorage() {
  try {
    localStorage.removeItem(geminiConsentStorageKey());
    localStorage.removeItem(conversationStorageKey());
    localStorage.removeItem('kanso-conversation');
  } catch {
    // A blocked storage API must not leave deleted records visible in memory.
  }
}
