import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import auth from '@/auth/authSlice';
import { user } from '@/pages/__tests__/fixtures';
const mock = vi.hoisted(() => ({ me: vi.fn() }));
vi.mock('@/app/api', () => ({ useMeQuery: mock.me }));
import { useCurrentUser } from './useCurrentUser';

beforeEach(() => mock.me.mockReset());
function wrapper({ children }: { children: React.ReactNode }) {
  const store = configureStore({ reducer: { auth }, preloadedState: { auth: { user, status: 'authenticated' as const, error: null } } });
  return <Provider store={store}>{children}</Provider>;
}
describe('shared current user', () => {
  it('uses the shared query cache without forced refetch on navigation', () => {
    const cached = { ...user, totalStitches: 45678 }; mock.me.mockReturnValue({ data: cached });
    const { result } = renderHook(useCurrentUser, { wrapper }); expect(result.current.user).toEqual(cached);
    expect(mock.me).toHaveBeenCalledWith(undefined, { skip: false });
  });
  it('keeps the authenticated profile available while the cache loads', () => {
    mock.me.mockReturnValue({ isLoading: true }); const { result } = renderHook(useCurrentUser, { wrapper }); expect(result.current.user).toEqual(user);
  });
});
