// Capture once before React mounts, so StrictMode cannot consume the fragment twice.
let token = '';
if (typeof window !== 'undefined' && ['/auth/verify-email', '/auth/reset-password'].includes(window.location.pathname)) {
  const value = new URLSearchParams(window.location.hash.slice(1)).get('token') || '';
  if (/^[A-Za-z0-9_-]{43}$/.test(value)) token = value;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
}
export function getLinkToken() { return token; }
export function clearLinkToken() { token = ''; }
