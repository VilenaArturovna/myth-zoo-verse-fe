import { describe, it, expect, vi } from 'vitest';
import { createSessionClient } from './session';
import { user } from './testFixtures';

const session = { accessToken: 'access-test', expiresIn: 900, user };
function setup() {
  const fetcher = vi.fn<typeof fetch>();
  const client = createSessionClient('http://api.test', fetcher);
  const reply = (body: unknown, status = 200) => fetcher.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  return { fetcher, client, reply };
}

describe('session client with stubbed transport', () => {
  it('logs in and gets fresh user via /me using Bearer', async () => {
    const { client, fetcher, reply } = setup(); reply(session); reply(user);
    expect(await client.login('/auth/login', { email: user.email, password: 'test' })).toEqual(user);
    expect(fetcher.mock.calls[1][0]).toBe('http://api.test/me');
    expect(fetcher.mock.calls[1][1]?.credentials).toBe('include');
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer access-test');
    expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
  });
  it('does not refresh bad login credentials', async () => {
    const { client, fetcher, reply } = setup(); reply({}, 401);
    await expect(client.login('/auth/login', {})).rejects.toMatchObject({ status: 401 }); expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('does not refresh or expire the session for a wrong current password', async () => {
    const { client, fetcher, reply } = setup(); const expired = vi.fn(); client.onExpired(expired);
    reply(session); reply(user); await client.login('/auth/login', {});
    reply({ code: 'CURRENT_PASSWORD_INVALID' }, 401);
    await expect(client.request('/me/password', { method: 'PATCH', body: JSON.stringify({ currentPassword: 'wrong', newPassword: 'new long password' }) })).rejects.toMatchObject({ status: 401, code: 'CURRENT_PASSWORD_INVALID' });
    expect(fetcher).toHaveBeenCalledTimes(3); expect(expired).not.toHaveBeenCalled();
    reply(user); await expect(client.request('/me')).resolves.toEqual(user);
  });
  it('preserves the session when token refresh succeeds but the current password is wrong', async () => {
    const { client, fetcher, reply } = setup(); const expired = vi.fn(); client.onExpired(expired);
    reply(session); reply(user); await client.login('/auth/login', {});
    reply({}, 401); reply({ csrfToken: 'csrf' }); reply(session); reply({ code: 'CURRENT_PASSWORD_INVALID' }, 401);
    await expect(client.request('/me/password', { method: 'PATCH', body: '{}' })).rejects.toMatchObject({ code: 'CURRENT_PASSWORD_INVALID' });
    expect(fetcher).toHaveBeenCalledTimes(6); expect(expired).not.toHaveBeenCalled();
  });
  it('restores cookies via CSRF and POST refresh before /me', async () => {
    const { client, fetcher, reply } = setup(); reply({ csrfToken: 'csrf-test' }); reply(session); reply(user);
    await expect(client.restore()).resolves.toEqual(user);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['http://api.test/auth/csrf', 'http://api.test/auth/refresh', 'http://api.test/me']);
    expect(fetcher.mock.calls[1][1]).toMatchObject({ method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'csrf-test' } });
  });
  it('coordinates simultaneous refreshes in one tab', async () => {
    const { client, fetcher, reply } = setup(); reply({ csrfToken: 'csrf' }); reply(session);
    await Promise.all([client.refresh(), client.refresh(), client.refresh()]); expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('retries a protected 401 only once after rotation', async () => {
    const { client, fetcher, reply } = setup(); reply(session); reply(user); await client.login('/auth/login', {});
    reply({}, 401); reply({ csrfToken: 'csrf' }); reply({ ...session, accessToken: 'new-access' }); reply(user);
    await expect(client.request('/me')).resolves.toEqual(user);
    expect(new Headers(fetcher.mock.calls[5][1]?.headers).get('Authorization')).toBe('Bearer new-access');
    expect(fetcher).toHaveBeenCalledTimes(6);
  });
  it('expires auth when refresh is unauthorized', async () => {
    const { client, fetcher, reply } = setup(); const expired = vi.fn(); client.onExpired(expired);
    reply({ csrfToken: 'csrf' }); reply({}, 401);
    await expect(client.restore()).rejects.toMatchObject({ status: 401 }); expect(expired).toHaveBeenCalledOnce(); expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('keeps temporary network failures separate from logout', async () => {
    const { client, fetcher } = setup(); const expired = vi.fn(); client.onExpired(expired); fetcher.mockRejectedValueOnce(new TypeError('network'));
    await expect(client.restore()).rejects.toMatchObject({ status: 0 }); expect(expired).not.toHaveBeenCalled();
  });
  it('recovers one refresh duplicate with newly bootstrapped CSRF', async () => {
    const { client, fetcher, reply } = setup(); reply({ csrfToken: 'old' }); reply({ code: 'REFRESH_ALREADY_ROTATED' }, 409); reply({ csrfToken: 'new' }); reply(session);
    await client.refresh(); expect(fetcher).toHaveBeenCalledTimes(4); expect(fetcher.mock.calls[3][1]).toMatchObject({ headers: { 'X-CSRF-Token': 'new' } });
  });
  it('does not loop on repeated 409 responses', async () => {
    const { client, fetcher, reply } = setup(); reply({ csrfToken: 'old' }); reply({ code: 'REFRESH_ALREADY_ROTATED' }, 409); reply({ csrfToken: 'new' }); reply({ code: 'REFRESH_ALREADY_ROTATED' }, 409);
    await expect(client.refresh()).rejects.toMatchObject({ status: 409 }); expect(fetcher).toHaveBeenCalledTimes(4);
  });
  it('does not retry a CSRF rejection', async () => {
    const { client, fetcher, reply } = setup(); reply({ csrfToken: 'csrf' }); reply({}, 403);
    await expect(client.refresh()).rejects.toMatchObject({ status: 403 }); expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it('logs out with CSRF and Bearer, then forgets access', async () => {
    const { client, fetcher, reply } = setup(); reply(session); reply(user); await client.login('/auth/login', {});
    reply({ csrfToken: 'csrf' }); reply({ message: 'ok' }); await client.logout();
    expect(fetcher.mock.calls[3][1]).toMatchObject({ method: 'POST', body: '{}' });
    const headers = new Headers(fetcher.mock.calls[3][1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer access-test'); expect(headers.get('X-CSRF-Token')).toBe('csrf');
    reply({}, 401); await expect(client.request('/me')).rejects.toMatchObject({ status: 401 }); expect(fetcher.mock.calls[4][0]).toBe('http://api.test/auth/csrf');
  });
  it('refreshes expired access before logout', async () => {
    const { client, fetcher, reply } = setup(); reply({ ...session, expiresIn: 6 }); reply(user); await client.login('/auth/login', {});
    const now = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(now + 7000);
    reply({ csrfToken: 'csrf' }); reply(session); reply({ csrfToken: 'fresh-csrf' }); reply({ message: 'ok' }); await client.logout();
    expect(fetcher.mock.calls.slice(2).map(([url]) => url)).toEqual(['http://api.test/auth/csrf', 'http://api.test/auth/refresh', 'http://api.test/auth/csrf', 'http://api.test/auth/logout']);
  });
  it('does not resurrect a cleared session after an in-flight refresh', async () => {
    const { client, fetcher, reply } = setup(); reply({ csrfToken: 'csrf' });
    let resolve!: (response: Response) => void;
    fetcher.mockImplementationOnce(() => new Promise<Response>(done => { resolve = done; }));
    const refreshing = client.refresh(); await vi.waitFor(() => expect(resolve).toBeDefined()); client.clear(); resolve(new Response(JSON.stringify(session)));
    await expect(refreshing).rejects.toMatchObject({ status: 499 });
  });
  it('keeps access available when server logout fails', async () => {
    const { client, fetcher, reply } = setup(); reply(session); reply(user); await client.login('/auth/login', {});
    reply({ csrfToken: 'csrf' }); reply({}, 503);
    await expect(client.logout()).rejects.toMatchObject({ status: 503 });
    reply(user); await expect(client.request('/me')).resolves.toEqual(user);
    expect(new Headers(fetcher.mock.calls[4][1]?.headers).get('Authorization')).toBe('Bearer access-test');
  });
  it('stops after the retried protected request is also unauthorized', async () => {
    const { client, fetcher, reply } = setup(); const expired = vi.fn(); client.onExpired(expired);
    reply(session); reply(user); await client.login('/auth/login', {});
    reply({}, 401); reply({ csrfToken: 'csrf' }); reply(session); reply({}, 401);
    await expect(client.request('/me')).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledOnce(); expect(fetcher).toHaveBeenCalledTimes(6);
  });

  it('sends multipart files with Bearer and lets the browser set the boundary', async () => {
    const { client, fetcher, reply } = setup(); reply(session); reply(user); await client.login('/auth/login', {});
    const body = new FormData(); body.append('file', new File(['image'], 'photo.jpg', { type: 'image/jpeg' }));
    reply({ reportId: 'report', type: 'start' }); await client.request('/reports/report/photos/start', { method: 'POST', body });
    const options = fetcher.mock.calls[2][1]; expect(options?.body).toBe(body);
    expect(new Headers(options?.headers).get('Content-Type')).toBeNull();
    expect(new Headers(options?.headers).get('Authorization')).toBe('Bearer access-test'); expect(options?.credentials).toBe('include');
  });

  it('keeps CSRF, refresh cookies and Bearer working under the dev proxy prefix', async () => {
    const fetcher = vi.fn<typeof fetch>(); const client = createSessionClient('/api', fetcher);
    for (const value of [{ csrfToken: 'csrf-test' }, session, user]) fetcher.mockResolvedValueOnce(new Response(JSON.stringify(value)));
    await expect(client.restore()).resolves.toEqual(user);
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(['/api/auth/csrf', '/api/auth/refresh', '/api/me']);
    for (const [, options] of fetcher.mock.calls) expect(options?.credentials).toBe('include');
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('X-CSRF-Token')).toBe('csrf-test');
    expect(new Headers(fetcher.mock.calls[2][1]?.headers).get('Authorization')).toBe('Bearer access-test');
  });

});
