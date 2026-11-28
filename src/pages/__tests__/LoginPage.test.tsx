import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import auth from '@/auth/authSlice';
import type { User } from '@/auth/types';
import { user } from '@/auth/testFixtures';
import LoginPage from '@/pages/LoginPage';
const mocks = vi.hoisted(() => ({ login: vi.fn(), announce: vi.fn() }));
vi.mock('@/app/api', () => ({ useLoginMutation: () => [mocks.login, { isLoading: false }] }));
vi.mock('@/auth/bootstrap', () => ({ announceAuth: mocks.announce, restoreSession: vi.fn() }));
vi.mock('@/components/TelegramButton', () => ({ TelegramButton: ({ onSuccess }: { onSuccess: (user: User) => void }) => <button onClick={() => onSuccess(user)}>Telegram mock</button> }));
beforeEach(() => { vi.clearAllMocks(); mocks.login.mockReturnValue({ unwrap: () => Promise.resolve(user) }); });
function Target() { const location = useLocation(); return <output data-testid="target">{location.pathname + location.search}</output>; }
function mount(returnTo?: unknown) {
  const store = configureStore({ reducer: { auth }, preloadedState: { auth: { user: null, status: 'anonymous' as const, error: null } } });
  return render(<Provider store={store}><MemoryRouter initialEntries={[{ pathname: '/login', state: { returnTo } }]}><Routes><Route path="/login" element={<LoginPage />} /><Route path="*" element={<Target />} /></Routes></MemoryRouter></Provider>);
}
for (const method of ['email', 'telegram']) describe(`${method} login destination`, () => {
  it.each([[undefined, '/'], ['/reports/new', '/reports/new'], ['/reports/id?step=2', '/reports/id?step=2'], ['/review', '/review'], ['/profile', '/profile'], ['https://evil.test', '/'], ['/login', '/']])('returns from %p to %s', async (returnTo, expected) => {
    mount(returnTo);
    if (method === 'email') {
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@example.com' } }); fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'legacy password' } }); fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
    } else fireEvent.click(screen.getByRole('button', { name: 'Telegram mock' }));
    expect((await screen.findByTestId('target')).textContent).toBe(expected); expect(mocks.announce).toHaveBeenCalledWith('login');
    if (method === 'email') expect(mocks.login).toHaveBeenCalledWith({ email: 'test@example.com', password: 'legacy password' });
  });
});
