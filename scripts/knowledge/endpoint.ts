/** Authenticated calls can use plaintext HTTP only for local development. */
export function knowledgeEndpoint(target: string) {
  const url = new URL(target);
  const local =
    url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !local) || url.username || url.password) {
    throw new Error('USE_HTTPS');
  }
  return url;
}
