import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useReportAutosave } from './useReportAutosave';
import { detail, report } from '@/pages/__tests__/fixtures';
function deferred() { let resolve!: (value?: unknown) => void; let reject!: (error: unknown) => void; const promise = new Promise<unknown>((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
const draft = { ...detail(report('draft')), crosses: 100 };
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('serialized report autosave', () => {
  it('does not save initial server values and debounces typing', async () => {
    const save = vi.fn().mockResolvedValue({}); const { result } = renderHook(() => useReportAutosave(draft, save));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); expect(save).not.toHaveBeenCalled();
    act(() => result.current.change('crosses', '1')); act(() => result.current.change('crosses', '120'));
    await act(async () => { await vi.advanceTimersByTimeAsync(649); }); expect(save).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); }); expect(save).toHaveBeenCalledOnce(); expect(save.mock.calls[0][0].crosses).toBe(120); expect(result.current.status).toBe('saved');
  });
  it('waits for server confirmation before saying saved', async () => {
    const pending = deferred(); const save = vi.fn(() => pending.promise); const { result } = renderHook(() => useReportAutosave(draft, save));
    act(() => result.current.change('crosses', '150')); await act(async () => { await vi.advanceTimersByTimeAsync(650); });
    expect(result.current.status).toBe('saving'); expect(result.current.dirty).toBe(true);
    await act(async () => { pending.resolve(); }); expect(result.current.status).toBe('saved');
  });
  it('serializes updates and never overwrites newer local values with a stale response', async () => {
    const first = deferred(); const second = deferred(); const save = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { result } = renderHook(() => useReportAutosave(draft, save));
    act(() => result.current.change('crosses', '150')); await act(async () => { await vi.advanceTimersByTimeAsync(650); });
    act(() => result.current.change('crosses', '200')); await act(async () => { await vi.advanceTimersByTimeAsync(650); }); expect(save).toHaveBeenCalledOnce();
    await act(async () => { first.resolve({ crosses: 150 }); }); expect(save).toHaveBeenCalledTimes(2); expect(save.mock.calls[1][0].crosses).toBe(200); expect(result.current.form.crosses).toBe('200'); expect(result.current.status).toBe('saving');
    await act(async () => { second.resolve({ crosses: 200 }); }); expect(result.current.status).toBe('saved');
  });
  it('saves a revert after an older in-flight edit rather than claiming it is already saved', async () => {
    const first = deferred(); const save = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue({}); const { result } = renderHook(() => useReportAutosave(draft, save));
    act(() => result.current.change('crosses', '150')); await act(async () => { await vi.advanceTimersByTimeAsync(650); });
    act(() => result.current.change('crosses', '100')); expect(result.current.status).toBe('saving');
    await act(async () => { first.resolve(); }); expect(save.mock.calls[1][0].crosses).toBe(100); expect(result.current.status).toBe('saved');
  });
  it('exposes save errors and retries the same current values', async () => {
    const save = vi.fn().mockRejectedValueOnce({ status: 503 }).mockResolvedValue({}); const { result } = renderHook(() => useReportAutosave(draft, save));
    act(() => result.current.change('userComment', 'Комментарий')); await act(async () => { await vi.advanceTimersByTimeAsync(650); });
    expect(result.current.status).toBe('error'); expect(result.current.dirty).toBe(true);
    await act(async () => { await result.current.flush(); }); expect(save.mock.calls[1][0].userComment).toBe('Комментарий'); expect(result.current.status).toBe('saved');
  });
  it('flushes before submission without waiting for the debounce', async () => {
    const save = vi.fn().mockResolvedValue({}); const { result } = renderHook(() => useReportAutosave(draft, save));
    act(() => result.current.change('crosses', '111')); await act(async () => { await result.current.flush(); }); expect(save.mock.calls[0][0].crosses).toBe(111); expect(result.current.dirty).toBe(false);
  });
  it('keeps local edits when RTK detail refetches with older data', () => {
    const save = vi.fn(); const { result, rerender } = renderHook(({ data }) => useReportAutosave(data, save), { initialProps: { data: draft } });
    act(() => result.current.change('crosses', '123')); rerender({ data: { ...draft, crosses: 100 } }); expect(result.current.form.crosses).toBe('123');
  });
  it('does not send invalid values', async () => {
    const save = vi.fn(); const { result } = renderHook(() => useReportAutosave(draft, save)); act(() => result.current.change('crosses', '-3'));
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); expect(save).not.toHaveBeenCalled(); expect(result.current.dirty).toBe(true);
  });
  it('stops queued writes after unmount', async () => {
    const first = deferred(); const save = vi.fn(() => first.promise); const { result, unmount } = renderHook(() => useReportAutosave(draft, save));
    act(() => result.current.change('crosses', '200')); await act(async () => { await vi.advanceTimersByTimeAsync(650); }); act(() => result.current.change('crosses', '300')); unmount();
    await act(async () => { first.resolve(); }); expect(save).toHaveBeenCalledOnce();
  });
});
