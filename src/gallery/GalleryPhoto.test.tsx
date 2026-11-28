import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GalleryPhoto } from './GalleryPhoto';
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(() => vi.useRealTimers());
const signed = (expires: number) => `https://storage.test/photo?X-Amz-Date=20261125T120000Z&X-Amz-Expires=${expires}`;
describe('public gallery photos', () => {
  it('shows a lazy image and skeleton until load without requesting another URL', () => {
    const refresh = vi.fn(); render(<GalleryPhoto url="https://storage.test/photo" label="Стартовое фото" onRefresh={refresh} />);
    expect(screen.getByRole('img')).toHaveAttribute('loading', 'lazy'); expect(screen.getByRole('status')).toHaveAccessibleName('Загружаем: Стартовое фото');
    fireEvent.load(screen.getByRole('img')); expect(screen.queryByRole('status')).not.toBeInTheDocument(); expect(refresh).not.toHaveBeenCalled();
  });
  it('opens and closes enlarged originals using the exact same URL', () => {
    render(<GalleryPhoto url="https://storage.test/original" label="Финишное фото" onRefresh={vi.fn()} enlarge />);
    fireEvent.click(screen.getByRole('button', { name: 'Увеличить: Финишное фото' })); expect(screen.getByAltText('Финишное фото — увеличенный просмотр')).toHaveAttribute('src', 'https://storage.test/original');
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть диалог' })); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('retries only on explicit action after a failed image', async () => {
    const refresh = vi.fn().mockResolvedValue('https://storage.test/new'); render(<GalleryPhoto url="https://storage.test/old" label="Стартовое фото" onRefresh={refresh} />);
    fireEvent.error(screen.getByRole('img')); expect(refresh).not.toHaveBeenCalled(); expect(screen.queryByRole('img')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/new')); expect(refresh).toHaveBeenCalledOnce();
  });
  it('blocks duplicate retries and preserves successful siblings and URLs', async () => {
    let finish!: (url: string) => void; const refresh = vi.fn(() => new Promise<string>(resolve => { finish = resolve; }));
    const view = render(<><GalleryPhoto url="https://storage.test/start" label="Старт" onRefresh={refresh} /><GalleryPhoto url="https://storage.test/finish" label="Финиш" onRefresh={vi.fn()} /></>);
    const finishNode = screen.getByAltText('Финиш'); fireEvent.load(finishNode); fireEvent.error(screen.getByAltText('Старт'));
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); expect(refresh).toHaveBeenCalledOnce(); expect(screen.getByRole('button', { name: 'Повторить' })).toBeDisabled();
    await act(async () => { finish('https://storage.test/new-start'); });
    view.rerender(<><GalleryPhoto url="https://storage.test/new-start" label="Старт" onRefresh={refresh} /><GalleryPhoto url="https://storage.test/unrequested-new-finish" label="Финиш" onRefresh={vi.fn()} /></>);
    expect(screen.getByAltText('Финиш')).toBe(finishNode); expect(finishNode).toHaveAttribute('src', 'https://storage.test/finish');
  });
  it('keeps a successful image node and URL on repeated renders', () => {
    const refresh = vi.fn(); const view = render(<GalleryPhoto url="https://storage.test/same" label="Фото" onRefresh={refresh} />); const node = screen.getByRole('img'); fireEvent.load(node);
    view.rerender(<GalleryPhoto url="https://storage.test/same" label="Фото" onRefresh={refresh} />); expect(screen.getByRole('img')).toBe(node); expect(refresh).not.toHaveBeenCalled();
  });
  it('hides an expired presigned URL and retries through the supplied API callback', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-25T12:00:00Z'));
    const refresh = vi.fn().mockResolvedValue(signed(300)); render(<GalleryPhoto url={signed(2)} label="Фото" onRefresh={refresh} />);
    expect(screen.getByRole('img')).toBeInTheDocument(); act(() => vi.advanceTimersByTime(3000)); expect(screen.queryByRole('img')).not.toBeInTheDocument(); expect(refresh).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); }); expect(screen.getByRole('img')).toHaveAttribute('src', signed(300));
  });
  it('does not render an already expired link or absent photo as a broken img', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-25T12:10:00Z')); render(<GalleryPhoto url={signed(60)} label="Фото" onRefresh={vi.fn()} />); expect(screen.queryByRole('img')).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
  });
  it('keeps a failed retry local without looping or storing signed links', async () => {
    const refresh = vi.fn().mockRejectedValue({ status: 503 }); render(<GalleryPhoto url="https://storage.test/temporary" label="Фото" onRefresh={refresh} />); fireEvent.error(screen.getByRole('img')); fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Повторить' })).toBeEnabled()); expect(refresh).toHaveBeenCalledOnce(); expect(localStorage.length).toBe(0); expect(sessionStorage.length).toBe(0);
  });
});
