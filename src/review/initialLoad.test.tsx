import { StrictMode, type ReactNode } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import type { QueryCacheKey } from '@reduxjs/toolkit/query';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reviewApi } from './api';
import { useReviewQueue } from './useReviewQueue';
import ReviewPage from '@/pages/ReviewPage';
import { sessionClient } from '@/auth/session';
import { ApiError } from '@/auth/errors';
import { assignment, deferred } from './testFixtures';

function createStore() {
  return configureStore({ reducer: { [reviewApi.reducerPath]: reviewApi.reducer }, middleware: getDefault => getDefault().concat(reviewApi.middleware) });
}
const stores: ReturnType<typeof createStore>[] = [];
function harness() {
  const store = createStore(); stores.push(store);
  const wrapper = ({ children }: { children: ReactNode }) => <StrictMode><Provider store={store}>{children}</Provider></StrictMode>;
  return { store, wrapper };
}
afterEach(() => { for (const store of stores.splice(0)) store.dispatch(reviewApi.util.resetApiState()); vi.restoreAllMocks(); });
const now = Date.parse('2026-11-21T12:00:00Z');
function mockTransport() {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const report = assignment('existing', new Date(now + 123000).toISOString());
  const next = vi.fn().mockResolvedValue({ ...report, status: 'inReview' });
  const transport = vi.spyOn(sessionClient, 'request').mockImplementation(path => {
    if (path === '/reports/next') return next() as never;
    if (path.includes('/photos/')) return Promise.resolve({ reportId: report.id, type: path.split('/').at(-1), url: 'https://storage.test/image', expiresIn: 120 }) as never;
    throw new Error('Unexpected API request');
  });
  return { report, next, transport };
}

describe('initial review load with real RTK Query hooks and mocked transport', () => {
  it('uses the first response even if subscription cleanup removes the RTK result before completion', async () => {
    const report = assignment(); const pending = deferred<unknown>();
    const transport = vi.spyOn(sessionClient, 'request').mockImplementation(() => pending.promise as never);
    const { store, wrapper } = harness(); const phases: string[] = [];
    const { result } = renderHook(() => { const queue = useReviewQueue(); phases.push(queue.phase); return queue; }, { wrapper });
    await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));
    act(() => {
      // Reproduce cache removal in the subscription cleanup gap while HTTP is still pending.
      for (const key of Object.keys(store.getState().api.queries)) store.dispatch(reviewApi.internalActions.removeQueryResult({ queryCacheKey: key as QueryCacheKey }));
      for (const key of Object.keys(store.getState().api.mutations)) store.dispatch(reviewApi.internalActions.removeMutationResult({ requestId: key }));
    });
    await act(async () => { pending.resolve({ ...report, status: 'inReview' }); });
    await waitFor(() => expect(result.current.assignment).toEqual(report));
    expect(result.current.phase).toBe('assigned'); expect(phases).not.toContain('empty'); expect(transport).toHaveBeenCalledTimes(1);
  });
  it('immediately displays the first report, its photos and original absolute timer', async () => {
    const { report, next, transport } = mockTransport(); const { wrapper } = harness(); render(<ReviewPage />, { wrapper });
    expect(await screen.findByText(report.codeWord)).toBeInTheDocument();
    expect(await screen.findByAltText('Стартовое фото')).toBeInTheDocument(); expect(screen.getByAltText('Финишное фото')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('02:03'); expect(screen.queryByText('Сейчас нет отчётов для проверки')).not.toBeInTheDocument();
    expect(next).toHaveBeenCalledOnce(); expect(transport.mock.calls.every(([path]) => path === '/reports/next' || path.includes('/photos/'))).toBe(true);
  });
  it('keeps the assigned report on repeated renders without issuing another GET', async () => {
    const { report, next } = mockTransport(); const { wrapper } = harness(); const { result, rerender } = renderHook(useReviewQueue, { wrapper });
    await waitFor(() => expect(result.current.phase).toBe('assigned'));
    rerender(); rerender(); expect(result.current.assignment).toEqual(report); expect(next).toHaveBeenCalledOnce();
  });
  it('approves without a dialog, blocks duplicate actions and automatically loads the next assignment', async () => {
    const { report, next, transport } = mockTransport(); const pending = deferred<unknown>();
    const decide = vi.fn(() => pending.promise); const originalTransport = transport.getMockImplementation()!;
    transport.mockImplementation((path, options) => path === `/reports/${report.id}/approve` ? decide() as never : originalTransport(path, options));
    const { wrapper } = harness(); render(<ReviewPage />, { wrapper }); await screen.findByText(report.codeWord);
    const approve = screen.getByRole('button', { name: 'Подтвердить' });
    fireEvent.click(approve); fireEvent.click(approve);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    for (const name of ['Подтвердить', 'Отклонить', 'Пропустить']) {
      const button = screen.getByRole('button', { name }); expect(button).toBeDisabled(); fireEvent.click(button);
    }
    expect(decide).toHaveBeenCalledOnce(); expect(next).toHaveBeenCalledOnce();
    expect(transport).toHaveBeenCalledWith(`/reports/${report.id}/approve`, { method: 'PATCH', body: JSON.stringify({ reviewAssignmentId: report.reviewAssignmentId }) });
    const successor = assignment('successor', report.reviewExpiresAt); next.mockResolvedValue({ ...successor, status: 'inReview' });
    await act(async () => { pending.resolve(null); });
    expect(await screen.findByText(successor.codeWord)).toBeInTheDocument(); expect(next).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(report.codeWord)).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Подтвердить' })).toBeEnabled();
  });
  it('restores the same assignment and deadline when returning to the page or reloading', async () => {
    const { report, next } = mockTransport(); const first = harness();
    const initial = render(<ReviewPage />, { wrapper: first.wrapper }); await screen.findByText(report.codeWord); initial.unmount();
    const returned = render(<ReviewPage />, { wrapper: first.wrapper }); await screen.findByText(report.codeWord); expect(screen.getByRole('timer')).toHaveTextContent('02:03'); returned.unmount();
    const reloaded = harness(); render(<ReviewPage />, { wrapper: reloaded.wrapper }); await screen.findByText(report.codeWord);
    expect(screen.getByRole('timer')).toHaveTextContent('02:03'); expect(next).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('Сейчас нет отчётов для проверки')).not.toBeInTheDocument();
  });
  it('uses the same loading logic for the manual queue button after an actual empty response', async () => {
    const { report, next } = mockTransport(); next.mockRejectedValueOnce(new ApiError(404)); const { wrapper } = harness(); render(<ReviewPage />, { wrapper });
    await screen.findByText('Сейчас нет отчётов для проверки'); fireEvent.click(screen.getByRole('button', { name: 'Проверить очередь' }));
    await screen.findByText(report.codeWord); expect(screen.getByRole('timer')).toHaveTextContent('02:03'); expect(next).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Сейчас нет отчётов для проверки')).not.toBeInTheDocument();
  });
});
