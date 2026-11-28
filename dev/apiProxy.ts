import type { IncomingMessage } from 'node:http';
import type { ProxyOptions } from 'vite';

export const NGROK_HOST = '0a09-185-77-216-16.ngrok-free.app';
export const NGROK_ORIGIN = `https://${NGROK_HOST}`;
export const BACKEND_TARGET = 'http://127.0.0.1:3000';
export const API_PROXY_CONTEXT = '^/api(?:/|$)';

const trustedOriginsByHost: Record<string, string> = {
  [NGROK_HOST]: NGROK_ORIGIN,
  [`${NGROK_HOST}:443`]: NGROK_ORIGIN,
  'localhost:5173': 'http://localhost:5173',
  '127.0.0.1:5173': 'http://127.0.0.1:5173',
};
export function rewriteApiPath(path: string) {
  return path.replace(/^\/api(?=\/|\?|$)/, '') || '/';
}

// Browsers omit Origin on same-origin GET. Supply it only for the CSRF bootstrap,
// with browser Fetch Metadata and an exact trusted Host; never overwrite Origin.
export function csrfBootstrapOrigin(req: Pick<IncomingMessage, 'method' | 'url' | 'headers'>): string | undefined {
  if (req.headers.origin !== undefined || req.method !== 'GET' || req.headers['sec-fetch-site'] !== 'same-origin') return;
  if (rewriteApiPath(req.url ?? '').split('?')[0] !== '/auth/csrf') return;
  const host = req.headers.host;
  if (typeof host === 'string') return Object.hasOwn(trustedOriginsByHost, host) ? trustedOriginsByHost[host] : undefined;
}
export function createApiProxy(): ProxyOptions {
  return {
    target: BACKEND_TARGET,
    changeOrigin: true,
    xfwd: false,
    rewrite: rewriteApiPath,
    // Keep HttpOnly/Secure/SameSite and host-only cookies. Only their URL path changes.
    cookiePathRewrite: { '/auth': '/api/auth', '/auth/telegram': '/api/auth/telegram' },
    configure(proxy) {
      proxy.on('proxyReq', (proxyReq, req) => {
        const origin = csrfBootstrapOrigin(req);
        if (origin) proxyReq.setHeader('Origin', origin);
      });
    },
  };
}
