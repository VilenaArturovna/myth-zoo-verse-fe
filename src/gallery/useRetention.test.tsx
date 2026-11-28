import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRetention } from './useRetention';
import { RETENTION_MS } from './model';
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-16T00:00:00Z')); });
afterEach(() => vi.useRealTimers());
describe('public photo retention', () => {
  it('hides photos when the seven-day deadline passes while the page remains open', () => {
    const approved = new Date(Date.now() - RETENTION_MS + 2000).toISOString(); const { result } = renderHook(() => useRetention(approved));
    expect(result.current).toBe(false); act(() => { vi.advanceTimersByTime(2000); }); expect(result.current).toBe(true);
  });
  it('rechecks after returning from a suspended background tab', () => {
    const approved = new Date(Date.now() - RETENTION_MS + 60000).toISOString(); const { result } = renderHook(() => useRetention(approved));
    act(() => { vi.setSystemTime(Date.now() + 120000); document.dispatchEvent(new Event('visibilitychange')); }); expect(result.current).toBe(true);
  });
});
