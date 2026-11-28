import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import GalleryPage from '@/pages/GalleryPage';
import GalleryReportPage from '@/pages/GalleryReportPage';
import { item, page } from './testFixtures';
import type { GalleryFilter } from './model';
const mocks = vi.hoisted(() => ({ gallery: vi.fn(), report: vi.fn(), retry: vi.fn(), refresh: vi.fn() }));
vi.mock('./api', () => ({ useGalleryQuery: mocks.gallery, usePublicReportQuery: mocks.report, useRefreshGalleryPhotoMutation: () => [mocks.refresh] }));
const authorId = '11111111-1111-4111-8111-111111111111', otherId = '22222222-2222-4222-8222-222222222222';
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
function mount(path = '/gallery') {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/gallery" element={<><GalleryPage /><Link to={`/gallery?page=3&authorId=${otherId}`}>Другой автор</Link></>} /><Route path="/gallery/:id" element={<GalleryReportPage />} /></Routes></MemoryRouter>);
}
beforeEach(() => {
  vi.clearAllMocks(); mocks.gallery.mockReturnValue({ currentData: page(), fulfilledTimeStamp: Date.now(), refetch: mocks.retry }); mocks.report.mockReturnValue({ currentData: item(), fulfilledTimeStamp: Date.now(), refetch: mocks.retry });
  mocks.refresh.mockReturnValue({ unwrap: () => Promise.resolve({ url: 'https://storage.test/new-link' }) });
});
describe('public gallery list', () => {
  it('renders compact public metadata before thumbnail pairs without technical/privacy text or confirmation dates', () => {
    mount(); expect(screen.getByRole('heading', { name: 'Все отчёты' })).toBeInTheDocument(); const card = screen.getByRole('article'); expect(card).toHaveClass('workspace-card');
    const children = Array.from(card.children); expect(children[0]).toHaveTextContent('Слово public-report'); expect(children[1]).toHaveTextContent('127 крестиков'); expect(children[2]).toHaveTextContent('Автор @Вилена'); expect(children[2]).toHaveTextContent('Проверил @Проверяющий');
    expect(screen.getByAltText('Стартовое фото')).toHaveAttribute('src', item().startThumbnailUrl); expect(screen.getByAltText('Финишное фото')).toHaveAttribute('src', item().finishThumbnailUrl);
    expect(card.querySelector('time')).toBeNull(); expect(card.querySelector('.gallery-card-photos')?.children).toHaveLength(2);
    expect(document.body.textContent).not.toMatch(/Общее вдохновение|аноним|семи суток|нормализован/i); expect(mocks.gallery).toHaveBeenCalledWith({ page: 1 }, { refetchOnMountOrArgChange: 60 });
  });
  it('uses backend thumbnail fallbacks verbatim and lazy-loads cards beyond the first pair', () => {
    const legacy = { ...item('legacy'), startThumbnailUrl: 'https://storage.test/legacy-original-fallback' }; mocks.gallery.mockReturnValue({ currentData: page([legacy, item('second'), item('third')]), fulfilledTimeStamp: Date.now() }); mount();
    expect(screen.getAllByAltText('Стартовое фото')[0]).toHaveAttribute('src', legacy.startThumbnailUrl); expect(screen.getAllByAltText('Стартовое фото')[2]).toHaveAttribute('loading', 'lazy');
  });
  it('keeps backend order and opens details with the return page and author filter', () => {
    mocks.gallery.mockReturnValue({ currentData: page([item('z-first'), item('a-second')], 2, 25), fulfilledTimeStamp: Date.now() }); mount(`/gallery?page=2&authorId=${authorId}`);
    expect(screen.getAllByRole('link', { name: 'Посмотреть отчёт' }).map(link => link.getAttribute('href'))).toEqual([`/gallery/z-first?page=2&authorId=${authorId}`, `/gallery/a-second?page=2&authorId=${authorId}`]);
  });
  it('passes authorId to the API, shows the API nickname and preserves the filter through server pagination', () => {
    mocks.gallery.mockImplementation((filter: GalleryFilter) => ({ currentData: page([item()], filter.page, 25), fulfilledTimeStamp: Date.now() })); mount(`/gallery?authorId=${authorId}`);
    expect(screen.getByRole('heading', { name: 'Все отчёты @Вилена' })).toBeInTheDocument(); expect(mocks.gallery).toHaveBeenLastCalledWith({ page: 1, authorId }, { refetchOnMountOrArgChange: 60 });
    fireEvent.click(screen.getByRole('button', { name: 'Следующая страница всех отчётов' })); expect(mocks.gallery).toHaveBeenLastCalledWith({ page: 2, authorId }, { refetchOnMountOrArgChange: 60 }); expect(screen.getByText('Страница 2 из 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Предыдущая страница всех отчётов' })); expect(mocks.gallery).toHaveBeenLastCalledWith({ page: 1, authorId }, { refetchOnMountOrArgChange: 60 });
  });
  it('resets author and pagination together', () => {
    mocks.gallery.mockImplementation((filter: GalleryFilter) => ({ currentData: page([item()], filter.page, 25), fulfilledTimeStamp: Date.now() })); mount(`/gallery?page=2&authorId=${authorId}`); fireEvent.click(screen.getByRole('button', { name: 'Сбросить фильтр' }));
    expect(mocks.gallery).toHaveBeenLastCalledWith({ page: 1 }, { refetchOnMountOrArgChange: 60 }); expect(screen.getByRole('heading', { name: 'Все отчёты' })).toBeInTheDocument();
  });
  it('resets the page before fetching a changed author filter', async () => {
    mocks.gallery.mockImplementation((filter: GalleryFilter) => ({ currentData: page([{ ...item(), authorId: filter.authorId! }], filter.page, 50), fulfilledTimeStamp: Date.now() })); mount(`/gallery?page=4&authorId=${authorId}`); fireEvent.click(screen.getByRole('link', { name: 'Другой автор' }));
    await waitFor(() => expect(mocks.gallery).toHaveBeenLastCalledWith({ page: 1, authorId: otherId }, { refetchOnMountOrArgChange: 60 })); expect(mocks.gallery.mock.calls.some(([arg]) => arg.authorId === otherId && arg.page !== 1)).toBe(false);
  });
  it('shows a neutral empty filtered list without inventing a nickname', () => {
    mocks.gallery.mockReturnValue({ currentData: page([]) }); mount(`/gallery?authorId=${authorId}`); expect(screen.getByRole('heading', { name: 'Все отчёты' })).toBeInTheDocument(); expect(screen.getByText('Пока нет подтверждённых отчётов')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Сбросить фильтр' })).toBeInTheDocument();
  });
  it('shows skeletons without fabricated images and does not reuse a different page', () => {
    mocks.gallery.mockImplementation((filter: GalleryFilter) => filter.page === 1 ? { currentData: page([item('old')], 1, 24) } : { data: page([item('old')]), isFetching: true }); mount(); fireEvent.click(screen.getByRole('button', { name: 'Следующая страница всех отчётов' }));
    expect(screen.queryByRole('article')).not.toBeInTheDocument(); expect(screen.getByRole('status')).toHaveAccessibleName('Загружаем отчёты');
  });
  it('offers short refresh and first-page actions without new gallery infrastructure', () => {
    mocks.gallery.mockReturnValue({ currentData: page([], 9, 1), refetch: mocks.retry }); mount('/gallery?page=9'); fireEvent.click(screen.getByRole('button', { name: 'Обновить отчёты' })); expect(mocks.retry).toHaveBeenCalledOnce(); fireEvent.click(screen.getByRole('button', { name: 'На первую страницу' })); expect(mocks.gallery).toHaveBeenLastCalledWith({ page: 1 }, { refetchOnMountOrArgChange: 60 });
  });
  it('shows errors without treating storage failure as an empty list', () => {
    mocks.gallery.mockReturnValue({ error: { status: 503 }, refetch: mocks.retry }); mount(); expect(screen.getByRole('alert')).toHaveTextContent('временно недоступны'); expect(screen.queryByText('Пока нет подтверждённых отчётов')).not.toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); expect(mocks.retry).toHaveBeenCalledOnce();
  });
});
describe('public report detail', () => {
  it('puts all public information and the author filter action before the original photographs', () => {
    mount('/gallery/public-report'); const info = screen.getByRole('region', { name: 'Об отчёте' }), photos = screen.getByRole('region', { name: 'Фотографии отчёта' });
    expect(info.compareDocumentPosition(photos) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); expect(within(info).getByText('Слово public-report')).toBeInTheDocument(); expect(within(info).getByText('127')).toBeInTheDocument(); expect(within(info).getByText('крестиков')).toBeInTheDocument();
    expect(within(info).getByText('Автор').parentElement).toHaveTextContent('@Вилена'); expect(within(info).getByText('Проверил').parentElement).toHaveTextContent('@Проверяющий'); expect(within(info).getByText('Получено КС')).toBeInTheDocument(); expect(within(info).getByText('Отправлен')).toBeInTheDocument();
    expect(within(info).getByRole('link', { name: 'Все отчёты @Вилена' })).toHaveAttribute('href', `/gallery?authorId=${authorId}`);
    expect(screen.getByAltText('Стартовое фото')).toHaveAttribute('src', item().startPhotoUrl); expect(screen.getByAltText('Финишное фото')).toHaveAttribute('src', item().finishPhotoUrl); expect(screen.queryByRole('button', { name: 'Обновить фотографии' })).not.toBeInTheDocument();
  });
  it('opens the author list and preserves its server total', () => { mount('/gallery/public-report'); fireEvent.click(screen.getByRole('link', { name: 'Все отчёты @Вилена' })); expect(mocks.gallery).toHaveBeenLastCalledWith({ page: 1, authorId }, { refetchOnMountOrArgChange: 60 }); });
  it('preserves the filtered return page', () => { mount(`/gallery/public-report?page=2&authorId=${authorId}`); expect(screen.getByRole('link', { name: '← Вернуться ко всем отчётам' })).toHaveAttribute('href', `/gallery?page=2&authorId=${authorId}`); });
  it('hides zero stitch types but keeps the normalized numeric value unchanged', () => {
    mocks.report.mockReturnValue({ currentData: { ...item(), halfCrosses: 0, beads: 0 }, fulfilledTimeStamp: Date.now() }); mount('/gallery/public-report'); expect(screen.getByText('127')).toBeInTheDocument(); expect(screen.getAllByRole('listitem')).toHaveLength(3); expect(screen.queryByText(/Полукрестики:|Бисер:/)).not.toBeInTheDocument();
  });
  it('shows only allowlisted nicknames, never private profile fields, UUID text or history', () => {
    mocks.report.mockReturnValue({ currentData: { ...item(), firstName: 'PRIVATE-FIRST', email: 'PRIVATE-EMAIL', tgId: 'PRIVATE-TG', reviewerId: 'PRIVATE-ID', reviewerComment: 'PRIVATE-REASON', userComment: 'PRIVATE-COMMENT', history: ['PRIVATE-HISTORY'] }, fulfilledTimeStamp: Date.now() }); mount('/gallery/public-report'); expect(document.body.textContent).not.toContain('PRIVATE-'); expect(document.body.textContent).not.toContain(authorId);
  });
  it('opens and closes an original at its existing URL', () => {
    mount('/gallery/public-report'); fireEvent.click(screen.getByRole('button', { name: 'Увеличить: Стартовое фото' })); expect(within(screen.getByRole('dialog')).getByRole('img')).toHaveAttribute('src', item().startPhotoUrl); fireEvent.click(screen.getByRole('button', { name: 'Закрыть диалог' })); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('refreshes only the failed original and retains the successful image node and src', async () => {
    mount('/gallery/public-report'); const finish = screen.getByAltText('Финишное фото'); fireEvent.load(finish); fireEvent.error(screen.getByAltText('Стартовое фото')); fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
    await waitFor(() => expect(screen.getByAltText('Стартовое фото')).toHaveAttribute('src', 'https://storage.test/new-link')); expect(mocks.refresh).toHaveBeenCalledExactlyOnceWith({ id: 'public-report', photo: 'start' }); expect(screen.getByAltText('Финишное фото')).toBe(finish); expect(finish).toHaveAttribute('src', item().finishPhotoUrl); expect(mocks.retry).not.toHaveBeenCalled();
  });
  it('refreshes a failed thumbnail through its filtered list endpoint', async () => {
    mount(`/gallery?authorId=${authorId}`); fireEvent.error(screen.getByAltText('Стартовое фото')); fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); await waitFor(() => expect(mocks.refresh).toHaveBeenCalledWith({ id: 'public-report', photo: 'start', list: { page: 1, authorId } }));
  });
  it('does not fabricate an optional screenshot', () => { mocks.report.mockReturnValue({ currentData: { ...item(), sagaScreenshotUrl: undefined }, fulfilledTimeStamp: Date.now() }); mount('/gallery/public-report'); expect(screen.getAllByRole('img')).toHaveLength(2); });
  it('hides cached photos after backend 404', () => { mocks.report.mockReturnValue({ currentData: item(), error: { status: 404 } }); mount('/gallery/public-report'); expect(screen.getByText('Фотографии больше недоступны')).toBeInTheDocument(); expect(screen.queryByRole('img')).not.toBeInTheDocument(); });
  it('hides photos once retention expires without rendering broken images', () => { mocks.report.mockReturnValue({ currentData: { ...item(), approvedAt: '2020-01-01T00:00:00Z' } }); mount('/gallery/public-report'); expect(screen.getByText('Фотографии больше недоступны')).toBeInTheDocument(); expect(screen.queryByRole('img')).not.toBeInTheDocument(); });
  it('keeps storage errors separate from stale public photos', () => { mocks.report.mockReturnValue({ currentData: item(), error: { status: 503 }, refetch: mocks.retry }); mount('/gallery/public-report'); expect(screen.getByRole('alert')).toHaveTextContent('временно недоступны'); expect(screen.queryByRole('img')).not.toBeInTheDocument(); });
});
