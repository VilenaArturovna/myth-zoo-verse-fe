import { StrictMode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useReviewQueue } from './useReviewQueue';
import { assignment, deferred, reply } from './testFixtures';
import type { ReviewReport } from './model';
const mocks = vi.hoisted(() => ({ get: vi.fn(), decide: vi.fn() }));
vi.mock('./api', () => ({ useNextReviewMutation: () => [mocks.get], useReviewDecisionMutation: () => [mocks.decide] }));
const one = assignment('one');
beforeEach(() => { vi.clearAllMocks(); mocks.get.mockReturnValue(reply(one)); mocks.decide.mockReturnValue(reply(undefined)); });
async function mount() {
  const hook = renderHook(useReviewQueue);
  await waitFor(() => expect(hook.result.current.phase).toBe('assigned'));
  return hook;
}
describe('review assignment sequence', () => {
  it('fetches the current assignment on entry', async () => { const { result } = await mount(); expect(result.current.assignment).toEqual(one); expect(mocks.get).toHaveBeenCalledExactlyOnceWith(); });
  it('does not launch parallel entry requests in StrictMode', async () => {
    const pending = deferred<ReviewReport>(); mocks.get.mockReturnValue({ unwrap: () => pending.promise });
    const { result } = renderHook(useReviewQueue, { wrapper: StrictMode }); expect(mocks.get).toHaveBeenCalledOnce();
    await act(async () => { pending.resolve(one); }); expect(result.current.assignment).toEqual(one);
  });
  it('restores the same server assignment and deadline after remount', async () => {
    const first = await mount(); first.unmount(); const second = await mount();
    expect(second.result.current.assignment?.reviewAssignmentId).toBe(one.reviewAssignmentId); expect(second.result.current.assignment?.reviewExpiresAt).toBe(one.reviewExpiresAt); expect(mocks.get).toHaveBeenCalledTimes(2);
  });
  it('shows an empty queue', async () => { mocks.get.mockReturnValue(reply(null)); const { result } = renderHook(useReviewQueue); await waitFor(() => expect(result.current.phase).toBe('empty')); expect(result.current.assignment).toBeNull(); });
  it.each(['approve', 'reject', 'skip'] as const)('waits for confirmed %s before loading another report', async action => {
    const pending = deferred<void>(); mocks.decide.mockReturnValue({ unwrap: () => pending.promise }); const { result } = await mount();
    let work!: Promise<void>;
    act(() => { work = result.current.perform(action, 'Исправьте кодовое слово'); });
    expect(mocks.get).toHaveBeenCalledOnce();
    expect(mocks.decide).toHaveBeenCalledWith({ id: one.id, reviewAssignmentId: one.reviewAssignmentId, action, ...(action === 'reject' ? { reviewerComment: 'Исправьте кодовое слово' } : {}) });
    const next = assignment('two'); mocks.get.mockReturnValue(reply(next)); await act(async () => { pending.resolve(); await work; });
    expect(mocks.get).toHaveBeenCalledTimes(2); expect(result.current.assignment).toEqual(next);
  });
  it('accepts the same report in a new skip round using the new assignment ID', async () => {
    const { result } = await mount(); const next = { ...one, reviewAssignmentId: 'new-round-id' }; mocks.get.mockReturnValue(reply(next));
    await act(async () => { await result.current.perform('skip'); });
    await act(async () => { await result.current.perform('approve'); });
    expect(mocks.decide.mock.calls[1][0].reviewAssignmentId).toBe('new-round-id');
  });
  it('prevents two simultaneous decisions', async () => {
    const pending = deferred<void>(); mocks.decide.mockReturnValue({ unwrap: () => pending.promise }); const { result } = await mount();
    let work!: Promise<void>; act(() => { work = result.current.perform('approve'); void result.current.perform('skip'); }); expect(mocks.decide).toHaveBeenCalledOnce();
    await act(async () => { pending.resolve(); await work; });
  });
  it('does not send a blank rejection comment', async () => { const { result } = await mount(); await act(async () => { await result.current.perform('reject', ' \n '); }); expect(mocks.decide).not.toHaveBeenCalled(); expect(result.current.error).toContain('причину'); });
  it('blocks expired decisions and waits for an explicit next request', async () => {
    const past = assignment('expired', '2020-01-01T00:00:00Z'); mocks.get.mockReturnValue(reply(past)); const { result } = await mount();
    await act(async () => { await result.current.perform('approve'); }); expect(mocks.decide).not.toHaveBeenCalled(); expect(mocks.get).toHaveBeenCalledOnce();
  });
  it('retains the assignment and does not advance after validation failure', async () => {
    const { result } = await mount(); mocks.decide.mockReturnValue({ unwrap: () => Promise.reject({ status: 400 }) });
    await act(async () => { await result.current.perform('reject', 'Reason'); }); expect(result.current.assignment).toEqual(one); expect(mocks.get).toHaveBeenCalledOnce(); expect(result.current.error).toBeTruthy();
  });
  it('reconciles a lost action response without repeating the action', async () => {
    const { result } = await mount(); mocks.decide.mockReturnValue({ unwrap: () => Promise.reject({ status: 0 }) });
    await act(async () => { await result.current.perform('approve'); });
    expect(mocks.decide).toHaveBeenCalledOnce(); expect(mocks.get).toHaveBeenCalledTimes(2); expect(result.current.assignment).toEqual(one); expect(result.current.notice).toContain('не подтверждён'); expect(result.current.uncertain).toBe(false);
  });
  it('blocks further actions if both the decision and state reconciliation fail', async () => {
    const { result } = await mount(); mocks.decide.mockReturnValue({ unwrap: () => Promise.reject({ status: 503 }) }); mocks.get.mockReturnValue({ unwrap: () => Promise.reject({ status: 0 }) });
    await act(async () => { await result.current.perform('approve'); }); expect(result.current.uncertain).toBe(true);
    await act(async () => { await result.current.perform('skip'); }); expect(mocks.decide).toHaveBeenCalledOnce();
    mocks.get.mockReturnValue(reply(assignment('current'))); await act(async () => { await result.current.load(); }); expect(result.current.uncertain).toBe(false);
  });
  it('refreshes a stale server assignment on 409', async () => {
    const { result } = await mount(); mocks.decide.mockReturnValue({ unwrap: () => Promise.reject({ status: 409 }) }); mocks.get.mockReturnValue(reply(assignment('fresh')));
    await act(async () => { await result.current.perform('skip'); }); expect(result.current.assignment?.reviewAssignmentId).toBe('assignment-fresh');
  });
  it('can finish at an empty queue after success', async () => {
    const { result } = await mount(); mocks.get.mockReturnValue(reply(null)); await act(async () => { await result.current.perform('approve'); }); expect(result.current.phase).toBe('empty'); expect(result.current.assignment).toBeNull();
  });
  it('shows API errors and allows a single retry', async () => {
    mocks.get.mockReturnValue({ unwrap: () => Promise.reject({ status: 503 }) }); const { result } = renderHook(useReviewQueue); await waitFor(() => expect(result.current.phase).toBe('error'));
    mocks.get.mockReturnValue(reply(one)); await act(async () => { await result.current.load(); }); expect(result.current.assignment).toEqual(one);
  });
  it('never reuses a completed assignment when loading its successor fails', async () => {
    const { result } = await mount(); mocks.get.mockReturnValue({ unwrap: () => Promise.reject({ status: 0 }) });
    await act(async () => { await result.current.perform('approve'); });
    expect(result.current.assignment).toBeNull(); expect(result.current.uncertain).toBe(true);
    expect(result.current.notice).toBe('Отчёт подтверждён.');
    await act(async () => { await result.current.perform('reject', 'Comment'); }); expect(mocks.decide).toHaveBeenCalledOnce();
  });
  it('accepts the server current assignment after an ambiguous outcome without claiming the old decision succeeded', async () => {
    const { result } = await mount(); mocks.decide.mockReturnValue({ unwrap: () => Promise.reject({ status: 0 }) });
    mocks.get.mockReturnValue(reply(assignment('server-current')));
    await act(async () => { await result.current.perform('approve'); });
    expect(result.current.assignment?.reviewAssignmentId).toBe('assignment-server-current');
    expect(result.current.notice).toContain('не подтверждён'); expect(mocks.decide).toHaveBeenCalledOnce();
  });

  it('never interprets a missing result as an empty queue', async () => {
    mocks.get.mockReturnValue(reply(undefined)); const { result } = renderHook(useReviewQueue);
    await waitFor(() => expect(result.current.phase).toBe('error'));
    expect(result.current.assignment).toBeNull(); expect(result.current.phase).not.toBe('empty');
  });

});
