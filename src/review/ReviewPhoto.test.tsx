import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReviewPhoto } from './ReviewPhoto';
import { assignment, deferred, reply } from './testFixtures';
import type { PhotoLink } from '@/reports/api';
const mocks = vi.hoisted(() => ({ photo: vi.fn() }));
vi.mock('@/reports/api', () => ({ useLazyPhotoQuery: () => [mocks.photo] }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
const report = assignment();
const link = (url = 'https://storage.test/image') => ({ reportId: report.id, type: 'start' as const, url, expiresIn: 60 });
beforeEach(() => { vi.clearAllMocks(); mocks.photo.mockReturnValue(reply(link())); });
afterEach(() => vi.useRealTimers());
describe('review photos', () => {
  it('uses the protected photo API without requesting the owner profile or detail', async () => {
    render(<ReviewPhoto report={report} type="start" expired={false} />); expect(await screen.findByRole('img')).toHaveAttribute('src', link().url); expect(mocks.photo).toHaveBeenCalledWith({ id: report.id, type: 'start' }, false);
  });
  it('opens and closes an enlarged photo', async () => {
    render(<ReviewPhoto report={report} type="finish" expired={false} />); await screen.findByRole('img'); fireEvent.click(screen.getByRole('button', { name: 'Увеличить: Финишное фото' }));
    expect(screen.getByRole('dialog', { name: 'Финишное фото' })).toBeInTheDocument(); expect(screen.getByAltText('Финишное фото — увеличенный просмотр')).toHaveAttribute('src', link().url);
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть диалог' })); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('handles a missing optional screenshot', async () => {
    mocks.photo.mockReturnValue({ unwrap: () => Promise.reject({ status: 404 }) });
    const { container } = render(<ReviewPhoto report={report} type="screenshot" expired={false} />);
    await act(async () => {}); expect(mocks.photo).toHaveBeenCalledWith({ id: report.id, type: 'screenshot' }, false);
    expect(container).toBeEmptyDOMElement(); expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('shows image errors with an explicit retry', async () => {
    mocks.photo.mockReturnValue({ unwrap: () => Promise.reject({ status: 503 }) }); render(<ReviewPhoto report={report} type="start" expired={false} />);
    await screen.findByText(/Не удалось открыть фотографию/); mocks.photo.mockReturnValue(reply(link('https://storage.test/retry'))); fireEvent.click(screen.getByRole('button', { name: 'Обновить изображение' })); expect(await screen.findByRole('img')).toHaveAttribute('src', 'https://storage.test/retry');
  });
  it('renews the signed link using its TTL', async () => {
    vi.useFakeTimers(); render(<ReviewPhoto report={report} type="start" expired={false} />); await act(async () => {}); mocks.photo.mockReturnValue(reply(link('https://storage.test/renewed')));
    await act(async () => { await vi.advanceTimersByTimeAsync(57000); }); expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/renewed');
  });
  it('discards late links from an expired assignment', async () => {
    const pending = deferred<PhotoLink>(); mocks.photo.mockReturnValue({ unwrap: () => pending.promise });
    const { rerender } = render(<ReviewPhoto report={report} type="start" expired={false} />); rerender(<ReviewPhoto report={report} type="start" expired />);
    await act(async () => { pending.resolve(link()); }); expect(screen.queryByRole('img')).not.toBeInTheDocument(); expect(screen.getByText('Время доступа к фотографии истекло.')).toBeInTheDocument();
  });
  it('closes enlarged images and cancels renewal after expiry', async () => {
    const { rerender } = render(<ReviewPhoto report={report} type="start" expired={false} />); await screen.findByRole('img'); fireEvent.click(screen.getByRole('button', { name: 'Увеличить: Стартовое фото' })); rerender(<ReviewPhoto report={report} type="start" expired />);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
  it('does not reserve space for the optional screenshot while its existence is unknown', async () => {
    const pending = deferred<PhotoLink>(); mocks.photo.mockReturnValue({ unwrap: () => pending.promise });
    const { container } = render(<ReviewPhoto report={report} type="screenshot" expired={false} />);
    expect(container).toBeEmptyDOMElement();
    await act(async () => { pending.resolve({ ...link(), type: 'screenshot' }); });
    expect(screen.getByRole('heading', { name: 'Скриншот Saga/Paradise' })).toBeInTheDocument();
    expect(screen.getByAltText('Скриншот Saga/Paradise')).toBeInTheDocument();
  });
  it('does not render an empty screenshot block or retry controls when loading fails', async () => {
    mocks.photo.mockReturnValue({ unwrap: () => Promise.reject({ status: 503 }) });
    const { container } = render(<ReviewPhoto report={report} type="screenshot" expired={false} />); await act(async () => {});
    expect(container).toBeEmptyDOMElement();
  });

});
