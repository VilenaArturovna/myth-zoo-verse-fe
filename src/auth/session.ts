import { ApiError } from './errors';
import { safeApiMessage } from '@/app/apiErrors';
import { apiBaseUrl } from '@/app/apiUrl';
import type { Session, User } from './types';

// Tokens live only in this closure, outside Redux actions, caches and browser storage.
export function createSessionClient(baseUrl: string, fetcher: typeof fetch = (...args) => fetch(...args)) {
  let accessToken: string | null = null;
  let expiresAt = 0;
  let refreshFlight: Promise<void> | null = null;
  let generation = 0;
  let onExpired = () => {};

  async function raw<T>(path: string, options: RequestInit = {}): Promise<T> {
    try {
      const response = await fetcher(`${baseUrl.replace(/\/$/, '')}${path}`, {
        signal: AbortSignal.timeout(options.body instanceof FormData ? 120000 : 20000), ...options, credentials: 'include', cache: 'no-store',
        headers: { ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const code = data && typeof data === 'object' && 'code' in data && typeof data.code === 'string' ? data.code : undefined;
        throw new ApiError(response.status, code, path.startsWith('/embroidery/') ? safeApiMessage(response.status, data) : undefined);
      }
      return data as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0);
    }
  }
  function clear() { generation++; accessToken = null; expiresAt = 0; }
  function accept(session: Session) { generation++; accessToken = session.accessToken; expiresAt = Date.now() + session.expiresIn * 1000; }
  async function csrf() { return (await raw<{ csrfToken: string }>('/auth/csrf')).csrfToken; }

  async function rotate() {
    const currentGeneration = generation;
    try {
      const attempt = async () => raw<Session>('/auth/refresh', { method: 'POST', body: '{}', headers: { 'X-CSRF-Token': await csrf() } });
      let session: Session;
      try { session = await attempt(); }
      catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409 || error.code !== 'REFRESH_ALREADY_ROTATED') throw error;
        // Bounded recovery using the winner's new cookies; never retry the old CSRF value.
        await new Promise(resolve => setTimeout(resolve, 300));
        session = await attempt();
      }
      if (currentGeneration === generation) accept(session);
      else if (!accessToken) throw new ApiError(499);
    } catch (error) {
      if (currentGeneration === generation && error instanceof ApiError && error.status === 401) { clear(); onExpired(); }
      throw error;
    }
  }

  function refresh(staleToken = accessToken): Promise<void> {
    if (!refreshFlight) {
      const requestedGeneration = generation;
      const run = async () => {
        if (requestedGeneration !== generation && !accessToken) throw new ApiError(499);
        if (accessToken !== staleToken && accessToken && expiresAt > Date.now()) return;
        await rotate();
      };
      // Across tabs rotations are serialized; a waiting tab uses the updated cookie jar.
      refreshFlight = (async () => {
        if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request(`platform-auth:${baseUrl}`, async () => { await run(); });
        else await run();
      })().finally(() => { refreshFlight = null; });
    }
    return refreshFlight;
  }
  async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
    if (!accessToken || expiresAt <= Date.now() + 5000) await refresh();
    const sentToken = accessToken;
    const requestGeneration = generation;
    const send = async () => {
      const headers = new Headers(options.headers);
      if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
      if (path === '/auth/logout') headers.set('X-CSRF-Token', await csrf());
      return raw<T>(path, { ...options, headers: Object.fromEntries(headers.entries()) });
    };
    try { return await send(); }
    catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      if (path === '/me/password' && error.code === 'CURRENT_PASSWORD_INVALID') throw error;
      if (generation !== requestGeneration && !accessToken) throw error;
      await refresh(sentToken);
      try { return await send(); }
      catch (retryError) {
        if (retryError instanceof ApiError && retryError.status === 401 && !(path === '/me/password' && retryError.code === 'CURRENT_PASSWORD_INVALID')) { clear(); onExpired(); }
        throw retryError;
      }
    }
  }
  async function login(path: '/auth/login' | '/auth/telegram/complete', body: unknown): Promise<User> {
    const session = await raw<Session>(path, { method: 'POST', body: JSON.stringify(body) });
    accept(session);
    return request<User>('/me');
  }
  async function restore() { await refresh(); return request<User>('/me'); }
  async function logout() {
    await request('/auth/logout', { method: 'POST', body: '{}' });
    clear();
  }
  return { raw, request, login, restore, logout, refresh, clear, onExpired: (handler: () => void) => { onExpired = handler; } };
}

export const sessionClient = createSessionClient(apiBaseUrl(import.meta.env.VITE_API_URL, import.meta.env.DEV));
