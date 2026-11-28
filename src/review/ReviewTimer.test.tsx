import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReviewTimer, useReviewTime } from './ReviewTimer';
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-16T12:00:00Z')); });
afterEach(() => vi.useRealTimers());
describe('absolute review timer', () => {
  it('shows the clock icon and MM:SS without the extra label', () => {
    const { container } = render(<ReviewTimer seconds={123} />); expect(screen.getByRole('timer')).toHaveTextContent('02:03'); expect(screen.queryByText('Осталось')).not.toBeInTheDocument(); expect(container.querySelector('svg')).not.toBeNull();
  });
  it('uses the existing deadline instead of granting five minutes', () => {
    const { result } = renderHook(() => useReviewTime('2026-11-16T12:02:00Z')); expect(result.current).toBe(120);
  });
  it('recalculates immediately after returning from a background tab', () => {
    const { result } = renderHook(() => useReviewTime('2026-11-16T12:02:00Z'));
    act(() => { vi.setSystemTime(new Date('2026-11-16T12:01:30Z')); document.dispatchEvent(new Event('visibilitychange')); }); expect(result.current).toBe(30);
    act(() => { vi.setSystemTime(new Date('2026-11-16T12:02:01Z')); window.dispatchEvent(new Event('focus')); }); expect(result.current).toBe(0);
  });
  it('expires from current wall time even after skipped ticks', () => {
    const { result } = renderHook(() => useReviewTime('2026-11-16T12:00:02Z'));
    act(() => { vi.advanceTimersByTime(3000); }); expect(result.current).toBe(0);
  });
});
