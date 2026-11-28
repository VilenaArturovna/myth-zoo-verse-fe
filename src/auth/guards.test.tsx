import { describe, it, expect, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { render, screen } from '@testing-library/react';
import reducer, { type AuthState } from './authSlice';
import { user } from './testFixtures';
vi.mock('./bootstrap', () => ({ restoreSession: vi.fn() }));
import { ProtectedRoute, safeReturnTo } from './guards';
function LoginTarget() { const location = useLocation(); return <p>Login: {location.state?.returnTo}</p>; }
function renderGuard(auth: AuthState, roles?: ('admin' | 'reviewer')[]) {
  const store = configureStore({ reducer: { auth: reducer }, preloadedState: { auth } });
  render(<Provider store={store}><MemoryRouter initialEntries={['/review']}><Routes><Route element={<ProtectedRoute roles={roles} />}><Route path="/review" element={<p>Private content</p>} /></Route><Route path="/login" element={<LoginTarget />} /></Routes></MemoryRouter></Provider>);
}
describe('protected and role-based routes', () => {
  it('waits for restoration', () => { renderGuard({ status: 'loading', user: null, error: null }); expect(screen.getByRole('status')).toBeInTheDocument(); expect(screen.queryByText('Private content')).not.toBeInTheDocument(); });
  it('redirects guests and preserves the destination', async () => { renderGuard({ status: 'anonymous', user: null, error: null }); expect(await screen.findByText('Login: /review')).toBeInTheDocument(); });
  it('allows authenticated user on an ordinary protected route', () => { renderGuard({ status: 'authenticated', user, error: null }); expect(screen.getByText('Private content')).toBeInTheDocument(); });
  it('denies ordinary user access to review', () => { renderGuard({ status: 'authenticated', user, error: null }, ['reviewer', 'admin']); expect(screen.getByText('Доступ ограничен')).toBeInTheDocument(); expect(screen.queryByText('Private content')).not.toBeInTheDocument(); });
  it.each(['admin', 'reviewer'] as const)('allows %s to review', role => { renderGuard({ status: 'authenticated', user: { ...user, role }, error: null }, ['reviewer', 'admin']); expect(screen.getByText('Private content')).toBeInTheDocument(); });
  it('offers restoration retry on network failure', () => { renderGuard({ status: 'error', user: null, error: 'Offline' }); expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument(); });
  it.each(['https://evil.test', '//evil.test', '/\\evil.test', '/login', '/auth/reset-password'])('rejects unsafe return path %s', path => { expect(safeReturnTo(path)).toBe('/'); });
  it('keeps an internal return path', () => { expect(safeReturnTo('/reports/new?step=1')).toBe('/reports/new?step=1'); });
});
