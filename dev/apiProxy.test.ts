// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { ClientRequest, IncomingMessage } from 'node:http';
import viteConfig from '../vite.config';
import { API_PROXY_CONTEXT, BACKEND_TARGET, createApiProxy, csrfBootstrapOrigin, NGROK_HOST, NGROK_ORIGIN, rewriteApiPath } from './apiProxy';
function request(extra: Partial<IncomingMessage> = {}): Pick<IncomingMessage, 'method' | 'url' | 'headers'> {
  return { method: 'GET', url: '/auth/csrf', headers: { host: NGROK_HOST, 'sec-fetch-site': 'same-origin' }, ...extra };
}
describe('local same-origin API proxy', () => {
  it('keeps Vite restricted to the explicit existing ngrok host', () => {
    expect(viteConfig.server?.allowedHosts).toEqual([NGROK_HOST]);
    expect(viteConfig.server?.proxy?.[API_PROXY_CONTEXT]).toMatchObject({ target: BACKEND_TARGET, changeOrigin: true });
  });
  it('targets the actual backend port and rewrites exactly one API prefix', () => {
    expect(BACKEND_TARGET).toBe('http://127.0.0.1:3000');
    for (const path of ['/auth/telegram/start', '/auth/telegram/complete', '/auth/csrf', '/auth/refresh', '/auth/logout', '/me', '/reports/gallery?page=2&limit=12']) expect(rewriteApiPath(`/api${path}`)).toBe(path);
    expect(rewriteApiPath('/api/api/auth/refresh')).toBe('/api/auth/refresh');
  });
  it('does not proxy SPA routes or paths with a similar prefix', () => {
    const context = new RegExp(API_PROXY_CONTEXT);
    for (const path of ['/auth/verify-email', '/auth/reset-password', '/reports/new', '/reports/id', '/gallery', '/apiary']) expect(context.test(path)).toBe(false);
    expect(context.test('/api/auth/refresh')).toBe(true);
  });
  it('keeps the cookie paths aligned with browser requests, including logout clearing', () => {
    const options = createApiProxy();
    expect(options.cookiePathRewrite).toEqual({ '/auth': '/api/auth', '/auth/telegram': '/api/auth/telegram' });
    expect(options).not.toHaveProperty('cookieDomainRewrite');
    expect(options).not.toHaveProperty('secure', false);
  });
  it('changes upstream Host without accepting forwarded headers as a new trusted origin', () => {
    expect(createApiProxy()).toMatchObject({ changeOrigin: true, xfwd: false });
    expect(csrfBootstrapOrigin(request({ headers: { host: 'evil.test', 'x-forwarded-host': NGROK_HOST, 'x-forwarded-proto': 'https', 'sec-fetch-site': 'same-origin' } }))).toBeUndefined();
  });
  it('bootstraps CSRF for a same-origin browser GET on the exact HTTPS ngrok host', () => {
    expect(csrfBootstrapOrigin(request())).toBe(NGROK_ORIGIN);
    expect(csrfBootstrapOrigin(request({ url: '/api/auth/csrf' }))).toBe(NGROK_ORIGIN);
  });
  it.each(['https://evil.test', 'null', NGROK_ORIGIN, ''])('never replaces an existing Origin %s', origin => {
    expect(csrfBootstrapOrigin(request({ headers: { host: NGROK_HOST, origin, 'sec-fetch-site': 'same-origin' } }))).toBeUndefined();
  });
  it.each(['cross-site', 'same-site', 'none', undefined])('does not synthesize Origin for Fetch Metadata %s', site => {
    expect(csrfBootstrapOrigin(request({ headers: { host: NGROK_HOST, 'sec-fetch-site': site } }))).toBeUndefined();
  });
  it('does not synthesize Origin for POST, unrelated routes or unknown hosts', () => {
    expect(csrfBootstrapOrigin(request({ method: 'POST' }))).toBeUndefined();
    expect(csrfBootstrapOrigin(request({ url: '/auth/telegram/start' }))).toBeUndefined();
    expect(csrfBootstrapOrigin(request({ headers: { host: `${NGROK_HOST}.evil.test`, 'sec-fetch-site': 'same-origin' } }))).toBeUndefined();
  });
  it('supports exact localhost origins in local development', () => {
    expect(csrfBootstrapOrigin(request({ headers: { host: 'localhost:5173', 'sec-fetch-site': 'same-origin' } }))).toBe('http://localhost:5173');
  });
  it('only sets Origin for the narrow GET exception, leaving Host/cookies/CSRF untouched', () => {
    let handler!: (outgoing: ClientRequest, req: IncomingMessage) => void;
    const proxy = { on: vi.fn((_event: string, callback: typeof handler) => { handler = callback; }) };
    createApiProxy().configure!(proxy as never, createApiProxy());
    const outgoing = { setHeader: vi.fn() };
    handler(outgoing as unknown as ClientRequest, request() as IncomingMessage);
    expect(outgoing.setHeader).toHaveBeenCalledExactlyOnceWith('Origin', NGROK_ORIGIN);
    outgoing.setHeader.mockClear();
    handler(outgoing as unknown as ClientRequest, request({ method: 'POST', headers: { host: NGROK_HOST, origin: NGROK_ORIGIN, cookie: 'test-cookie', 'x-csrf-token': 'test-csrf' } }) as IncomingMessage);
    expect(outgoing.setHeader).not.toHaveBeenCalled();
  });
});
