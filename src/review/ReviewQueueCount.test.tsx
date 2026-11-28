import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { Provider } from 'react-redux';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import { api } from '@/app/api';
import auth, { authenticated, signedOut } from '@/auth/authSlice';
import { ApiError } from '@/auth/errors';
import type { User } from '@/auth/types';
import { PlatformHeader } from '@/components/PlatformHeader';
import { detail, report, user } from '@/pages/__tests__/fixtures';
import { reportsApi } from '@/reports/api';
import { reviewApi } from './api';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { request: mocks.request } }));
const countUrl = '/reports/review-queue/count';
const reviewer: User = { ...user, role: 'reviewer' };
let count: number;
let mutationFails: boolean;
const releases: (() => void)[] = [];
const stores: ReturnType<typeof makeStore>[] = [];
function makeStore(currentUser: User | null) {
  const store = configureStore({
    reducer: { auth, [api.reducerPath]: api.reducer },
    middleware: getDefault => getDefault().concat(api.middleware),
    preloadedState: { auth: { user: currentUser, status: currentUser ? 'authenticated' as const : 'anonymous' as const, error: null } },
  });
  return store;
}
function Shell() { return <><PlatformHeader /><Outlet /></>; }
async function settle(ms = 50) { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); }
async function mount(currentUser: User | null = reviewer) {
  const store = makeStore(currentUser);
  stores.push(store); releases.push(setupListeners(store.dispatch));
  render(<Provider store={store}><MemoryRouter><Routes><Route element={<Shell />}><Route path="/" element={<p>Главная</p>} /><Route path="/review" element={<p>Проверка</p>} /><Route path="/profile" element={<p>Профиль</p>} /></Route></Routes></MemoryRouter></Provider>);
  await settle(); return store;
}
function reads() { return mocks.request.mock.calls.filter(([url]) => url === countUrl); }
const badge = () => screen.queryByLabelText(/Отчётов в очереди/);

beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks(); count = 3; mutationFails = false;
  mocks.request.mockImplementation(async (url: string) => {
    if (url === countUrl) return { count };
    if (mutationFails) throw new ApiError(409);
    count = 2;
    return detail(report('pending', 'own-report'));
  });
});
afterEach(() => {
  cleanup(); for (const release of releases.splice(0)) release();
  for (const store of stores.splice(0)) store.dispatch(api.util.resetApiState());
  vi.useRealTimers();
});

describe('shared review count subscription', () => {
  it.each(['reviewer', 'admin'] as const)('loads immediately for %s and polls once every 300 seconds', async role => {
    await mount({ ...user, role }); expect(badge()).toHaveTextContent('3'); expect(reads()).toHaveLength(1);
    await settle(299000); expect(reads()).toHaveLength(1);
    count = 5; await settle(1000); expect(reads()).toHaveLength(2); expect(badge()).toHaveTextContent('5');
  });
  it.each([user, null])('does not request or poll without review access', async currentUser => {
    await mount(currentUser); await settle(900000); expect(reads()).toHaveLength(0); expect(badge()).toBeNull();
  });
  it('hides a zero count', async () => {
    count = 0; await mount(); expect(badge()).toBeNull(); expect(screen.getByRole('link', { name: 'Отчёты' })).toHaveAttribute('href', '/review');
  });
  it('pauses while the tab is hidden and refreshes when it becomes visible', async () => {
    await mount();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => { window.dispatchEvent(new Event('visibilitychange')); }); await settle();
    await settle(900000); expect(reads()).toHaveLength(1);
    visibility.mockReturnValue('visible'); count = 7;
    act(() => { window.dispatchEvent(new Event('visibilitychange')); }); await settle();
    expect(reads()).toHaveLength(2); expect(badge()).toHaveTextContent('7');
  });
  it('preserves the header and polling schedule across route changes', async () => {
    const store = await mount(); const header = screen.getByRole('banner');
    await settle(100000); fireEvent.click(screen.getByRole('link', { name: /Отчёты/ })); await settle();
    fireEvent.click(screen.getByRole('link', { name: 'Настройки' })); await settle();
    expect(screen.getByRole('banner')).toBe(header); expect(reads()).toHaveLength(1);
    expect(Object.keys(store.getState().api.queries)).toHaveLength(1);
    await settle(200000); expect(reads()).toHaveLength(2);
    await settle(300000); expect(reads()).toHaveLength(3);
  });
  it('stops polling on logout and handles role changes without resetting auth', async () => {
    const store = await mount(); act(() => { store.dispatch(signedOut()); }); await settle(600000);
    expect(reads()).toHaveLength(1); expect(badge()).toBeNull();
    act(() => { store.dispatch(authenticated(user)); }); await settle(600000); expect(reads()).toHaveLength(1);
    act(() => { store.dispatch(authenticated(reviewer)); }); await settle(); expect(reads()).toHaveLength(2);
    act(() => { store.dispatch(authenticated(user)); }); await settle(600000); expect(reads()).toHaveLength(2); expect(badge()).toBeNull();
  });
  it('does not display the previous account count while a new account loads', async () => {
    const store = await mount(); expect(badge()).toHaveTextContent('3');
    let resolve!: (value: { count: number }) => void;
    mocks.request.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    act(() => { store.dispatch(authenticated({ ...reviewer, id: 'another-reviewer' })); }); await settle();
    expect(badge()).toBeNull(); expect(reads()).toHaveLength(2);
    await act(async () => { resolve({ count: 9 }); }); await settle(); expect(badge()).toHaveTextContent('9');
  });
  it('silently handles API errors and leaves the review link working', async () => {
    mocks.request.mockRejectedValue(new ApiError(503)); await mount();
    expect(badge()).toBeNull(); expect(screen.queryByRole('alert')).not.toBeInTheDocument(); expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Отчёты' })); expect(screen.getByText('Проверка')).toBeInTheDocument();
    await settle(1000); expect(reads()).toHaveLength(1);
  });
});

const actions = ['submit', 'approve', 'reject', 'skip'] as const;
type Action = typeof actions[number];
function perform(store: ReturnType<typeof makeStore>, action: Action) {
  return action === 'submit'
    ? store.dispatch(reportsApi.endpoints.submitReport.initiate('own-report'))
    : store.dispatch(reviewApi.endpoints.reviewDecision.initiate({ id: 'assigned-report', action, reviewAssignmentId: 'original-assignment', ...(action === 'reject' ? { reviewerComment: 'Комментарий' } : {}) }));
}
describe('queue count invalidation after report actions', () => {
  it.each(actions)('refetches the authoritative count only after successful %s', async action => {
    const store = await mount(); await act(async () => { await perform(store, action); }); await settle();
    expect(reads()).toHaveLength(2); expect(badge()).toHaveTextContent('2');
    await act(async () => { await perform(store, action); }); await settle();
    expect(reads()).toHaveLength(3); expect(badge()).toHaveTextContent('2');
  });
  it.each(actions)('does not invalidate the count after failed %s', async action => {
    const store = await mount(); mutationFails = true;
    await act(async () => { await perform(store, action); }); await settle();
    expect(reads()).toHaveLength(1); expect(badge()).toHaveTextContent('3');
  });
  it.each(actions)('does not fetch an unsubscribed counter for a regular user after %s', async action => {
    const store = await mount(user); await act(async () => { await perform(store, action); }); await settle();
    expect(reads()).toHaveLength(0);
  });
});
