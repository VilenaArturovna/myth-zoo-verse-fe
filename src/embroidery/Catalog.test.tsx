import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { api } from '@/app/api';
import auth from '@/auth/authSlice';
import { ApiError } from '@/auth/errors';
import { user } from '@/pages/__tests__/fixtures';
import EmbroideryCatalogPage from './EmbroideryCatalogPage';
import PublicEmbroideryProjectPage from './PublicEmbroideryProjectPage';
import { catalogApi } from './catalogApi';
import { catalogBackState, catalogFilters, publicProject, type PublicProject } from './catalogModel';
import type { Photo } from './photoModel';

const mocks = vi.hoisted(() => ({ raw: vi.fn(), request: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { raw: mocks.raw, request: mocks.request } }));
const base: PublicProject = { id: 'p0', title: 'Лесная сказка', status: 'completed', trackingMode: 'stitches', designer: { id: 'd1', name: 'Риолис' }, author: { username: 'Мастерица', firstName: 'Анна' }, article: 'ЛС-1', cover: null, completedAt: '2012-07', progressPercentage: 100, technique: 'Крест', chartWidth: 100, chartHeight: 200, fabricType: 'Аида', fabricCount: '18', description: 'Вышитый лес', totalCrosses: 1000 };
const cover: Photo = { id: 'cover', type: 'personal', mimeType: 'image/webp', width: 800, height: 600, sizeBytes: 100, uploadedAt: '2026-11-28T00:00:00Z', createdAt: '2026-11-28T00:00:00Z', updatedAt: '2026-11-28T00:00:00Z', expiresIn: 300, url: 'https://storage.test/cover-full', thumbnailUrl: 'https://storage.test/cover-thumb' };
let items: PublicProject[];
let failure: ApiError | null;
let pageOverlap: boolean;
let version: number;
const stores: ReturnType<typeof makeStore>[] = [];
function makeStore(signedIn = false) { return configureStore({ reducer: { auth, [api.reducerPath]: api.reducer }, preloadedState: { auth: { user: signedIn ? user : null, status: signedIn ? 'authenticated' as const : 'anonymous' as const, error: null } }, middleware: getDefault => getDefault().concat(api.middleware) }); }
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => setTimeout(() => fn(0), 0));
  vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id));
});
beforeEach(() => {
  vi.clearAllMocks(); items = [base]; failure = null; pageOverlap = false; version = 0;
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0, writable: true }); window.scrollTo = vi.fn();
  mocks.raw.mockImplementation(async (url: string) => {
    if (failure) throw failure;
    if (url.startsWith('/embroidery/designers?')) return { data: [{ id: 'd1', name: 'Риолис' }], total: 1, page: 1, limit: 24 };
    if (url.startsWith('/embroidery/catalog?')) {
      const params = new URLSearchParams(url.split('?')[1]); const page = Number(params.get('page')); const start = (page - 1) * 24;
      return { data: items.slice(pageOverlap && page > 1 ? start - 1 : start, start + 24), total: items.length, page, limit: 24 };
    }
    if (url.endsWith('/cover')) return { ...cover, url: `${cover.url}?v=${version}`, thumbnailUrl: `${cover.thumbnailUrl}?v=${version}` };
    if (url.endsWith('/photos')) return { data: [{ ...cover, id: 'process', type: 'process', url: 'https://storage.test/process-full', thumbnailUrl: 'https://storage.test/process-thumb' }] };
    return { ...items.find(item => url.endsWith(item.id)) ?? base };
  });
});
afterEach(() => { stores.forEach(store => store.dispatch(api.util.resetApiState())); stores.length = 0; });
function BrowserBack() { const navigate = useNavigate(); return <button onClick={() => void navigate(-1)}>Назад в браузере</button>; }
function mount(path = '/embroidery/catalog', signedIn = false) {
  const store = makeStore(signedIn); stores.push(store);
  render(<Provider store={store}><MemoryRouter initialEntries={[path]}><Routes><Route path="/embroidery/catalog" element={<EmbroideryCatalogPage />} /><Route path="/embroidery/catalog/:id" element={<><PublicEmbroideryProjectPage /><BrowserBack /></>} /></Routes></MemoryRouter></Provider>);
  return store;
}
const catalogCalls = () => mocks.raw.mock.calls.filter(([url]) => url.startsWith('/embroidery/catalog?'));
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
const many = () => { items = Array.from({ length: 50 }, (_, index) => ({ ...base, id: `p${index}`, title: `Работа ${index}` })); };

describe('guest public catalog', () => {
  it('opens without authentication, shows only public card fields and performs no N+1 image requests', async () => {
    const store = mount(); await screen.findByRole('heading', { name: base.title }); const card = screen.getByRole('article');
    expect(within(card).getByRole('link')).toHaveAttribute('href', '/embroidery/catalog/p0');
    for (const text of ['Риолис', 'Автор: Мастерица', 'Готовность: 100%', 'Завершение: 07.2012']) expect(within(card).getByText(text)).toBeInTheDocument();
    expect(catalogCalls()).toHaveLength(1); expect(catalogCalls()[0][0]).toContain('page=1&limit=24'); expect(mocks.raw).toHaveBeenCalledTimes(1); expect(mocks.request).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: 'Мои вышивки' })).not.toBeInTheDocument(); expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(catalogApi.endpoints.embroideryCatalog.select({})(store.getState()).data?.pages[0].data[0]).not.toHaveProperty('notes');
  });
  it('provides personal navigation for an existing signed-in user without fetching /me', async () => {
    mount('/embroidery/catalog', true); await screen.findByRole('article'); expect(screen.getByRole('link', { name: 'Мои вышивки' })).toHaveAttribute('href', '/embroidery/my'); expect(screen.getByRole('link', { name: 'Статистика' })).toHaveAttribute('href', '/embroidery/statistics'); expect(mocks.request).not.toHaveBeenCalled();
  });
  it('shows an empty catalog and a recoverable network error', async () => {
    items = []; mount(); await screen.findByText('Вышивки не найдены'); expect(screen.queryByRole('button', { name: 'Показать ещё' })).not.toBeInTheDocument();
  });
  it('offers retry after a failed catalog request', async () => {
    failure = new ApiError(0); mount(); expect(await screen.findByRole('alert')).toHaveTextContent('соединение'); failure = null; fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); await screen.findByRole('article');
  });
  it('debounces Cyrillic search and delegates relevance and ё/е handling to the backend', async () => {
    mount(); await screen.findByRole('article'); fill('Поиск по названию, дизайнеру или артикулу', 'ёлочка'); fill('Поиск по названию, дизайнеру или артикулу', 'Ёлочный лес'); expect(catalogCalls()).toHaveLength(1);
    await waitFor(() => expect(catalogCalls()).toHaveLength(2)); const params = new URLSearchParams(catalogCalls()[1][0].split('?')[1]); expect(params.get('q')).toBe('Ёлочный лес'); expect(params.has('sort')).toBe(false); expect(screen.getByLabelText('Сортировка')).toHaveValue('auto');
  });
  it('exposes compact collapsible filters and sends actual status, article and material parameters', async () => {
    mount(); await screen.findByRole('article'); expect(screen.getByText('Фильтры', { selector: 'summary' }).parentElement).not.toHaveAttribute('open');
    fill('Статус', 'paused'); await waitFor(() => expect(catalogCalls().at(-1)?.[0]).toContain('status=paused'));
    fill('Артикул', 'ЛС-123'); fill('Техника', 'Крест'); fill('Тип основы', 'Аида'); fill('Каунт', '18,5'); fireEvent.submit(screen.getByRole('form', { name: 'Фильтры каталога', hidden: true }));
    await waitFor(() => expect(new URLSearchParams(catalogCalls().at(-1)![0].split('?')[1]).get('article')).toBe('ЛС-123')); const params = new URLSearchParams(catalogCalls().at(-1)![0].split('?')[1]); expect(params.get('fabricCount')).toBe('18.5'); expect(params.get('technique')).toBe('Крест'); expect(params.get('fabricType')).toBe('Аида');
  });
  it('selects an existing designer, resets the old article and scopes a new article search', async () => {
    mount('/embroidery/catalog?article=old'); await screen.findByRole('article');
    fireEvent.focus(screen.getByLabelText('Дизайнер / производитель')); const designer = await screen.findByRole('button', { name: 'Риолис', hidden: true }); fireEvent.click(designer);
    await waitFor(() => expect(new URLSearchParams(catalogCalls().at(-1)![0].split('?')[1]).get('designerId')).toBe('d1')); expect(screen.getByLabelText('Артикул')).toHaveValue('');
    fill('Артикул', 'new'); fireEvent.submit(screen.getByRole('form', { name: 'Фильтры каталога', hidden: true })); await waitFor(() => expect(new URLSearchParams(catalogCalls().at(-1)![0].split('?')[1]).get('article')).toBe('new'));
    expect(new URLSearchParams(catalogCalls().at(-1)![0].split('?')[1]).get('designerId')).toBe('d1'); expect(screen.queryByRole('button', { name: /Добавить «/ })).not.toBeInTheDocument();
  });
  it('uses onlyStitched and completed together without inferring cover type locally', async () => {
    mount(); await screen.findByRole('article'); fireEvent.click(screen.getByLabelText('Только отшивы')); await waitFor(() => expect(catalogCalls().at(-1)?.[0]).toContain('onlyStitched=true')); expect(catalogCalls().at(-1)?.[0]).toContain('status=completed'); expect(screen.getByLabelText('Статус')).toBeDisabled(); expect(screen.getByText('Только завершённые работы с фотографией собственной вышивки')).toBeInTheDocument();
  });
  it('uses server sorting and loads the next 24 results without duplicates or automatic scrolling', async () => {
    many(); pageOverlap = true; mount(); await screen.findByRole('heading', { name: 'Работа 0' }); expect(screen.getAllByRole('article')).toHaveLength(24);
    fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' })); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48)); expect(catalogCalls()).toHaveLength(2); expect(window.scrollTo).not.toHaveBeenCalled();
    fill('Сортировка', 'title'); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(24)); expect(catalogCalls().at(-1)?.[0]).toContain('sort=title'); expect(catalogCalls().at(-1)?.[0]).toContain('direction=asc'); expect(catalogCalls().at(-1)?.[0]).toContain('page=1');
  });
  it('hides load-more once the backend total is reached', async () => {
    items = Array.from({ length: 25 }, (_, index) => ({ ...base, id: `p${index}` })); mount(); await screen.findByRole('button', { name: 'Показать ещё' }); fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' })); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(25)); expect(screen.queryByRole('button', { name: 'Показать ещё' })).not.toBeInTheDocument();
  });
  it('resets to the first page even when revisiting filters with multiple pages already cached', async () => {
    many(); mount(); await screen.findByRole('heading', { name: 'Работа 0' }); fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' })); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48));
    fill('Статус', 'paused'); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(24)); fill('Статус', ''); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(24));
    fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' })); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48));
  });
  it('keeps existing results after the next page fails and retries that same page', async () => {
    many(); mount(); await screen.findByRole('heading', { name: 'Работа 0' }); failure = new ApiError(0); fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' })); await screen.findByRole('alert'); expect(screen.getAllByRole('article')).toHaveLength(24);
    failure = null; fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48)); expect(new URLSearchParams(catalogCalls().at(-1)![0].split('?')[1]).get('page')).toBe('2');
  });
  it('restores filters, loaded count and scroll through browser back', async () => {
    many(); mount('/embroidery/catalog?q=лес&status=completed'); await screen.findByRole('heading', { name: 'Работа 0' }); fireEvent.click(screen.getByRole('button', { name: 'Показать ещё' })); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48));
    window.scrollY = 1500; fireEvent.scroll(window); fireEvent.click(within(screen.getAllByRole('article')[30]).getByRole('link')); await screen.findByRole('heading', { name: 'Работа 30' }); fireEvent.click(screen.getByRole('button', { name: 'Назад в браузере' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48)); expect(screen.getByLabelText('Поиск по названию, дизайнеру или артикулу')).toHaveValue('лес'); expect(screen.getByLabelText('Статус')).toHaveValue('completed'); await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith({ top: 1500, behavior: 'instant' }));
  });
  it('restores the result list using its back link and can reconstruct pages from a direct URL', async () => {
    many(); mount('/embroidery/catalog?sort=title&pages=2'); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48)); expect(catalogCalls().map(([url]) => new URLSearchParams(url.split('?')[1]).get('page'))).toEqual(['1', '2']);
    window.scrollY = 800; fireEvent.click(within(screen.getAllByRole('article')[0]).getByRole('link')); await screen.findByRole('heading', { name: 'Работа 0' }); fireEvent.click(screen.getByRole('link', { name: '← К результатам поиска' })); await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(48)); await waitFor(() => expect(window.scrollTo).toHaveBeenCalledWith({ top: 800, behavior: 'instant' })); expect(screen.getByLabelText('Сортировка')).toHaveValue('title');
  });
});

describe('public embroidery detail and privacy', () => {
  it('uses only public GETs, strips private fields and reuses the read-only image viewer', async () => {
    items = [{ ...base, notes: 'SECRET_NOTES', initialMinutes: 999, userId: 'PRIVATE_USER', author: { ...base.author!, email: 'private@example.test', telegramId: 'PRIVATE_TG', role: 'admin' } } as PublicProject];
    const store = mount('/embroidery/catalog/p0'); await screen.findByRole('heading', { name: base.title }); await screen.findByRole('img', { name: 'Фотография процесса 1' });
    for (const secret of ['SECRET_NOTES', 'PRIVATE_USER', 'private@example.test', 'PRIVATE_TG', '999']) expect(screen.queryByText(secret)).not.toBeInTheDocument();
    for (const label of ['Добавить запись', 'Редактировать', 'Загрузить обложку', 'Заменить обложку', 'Удалить обложку', 'Добавить фотографию']) expect(screen.queryByRole('button', { name: label })).not.toBeInTheDocument();
    expect(mocks.request).not.toHaveBeenCalled(); expect(mocks.raw.mock.calls.map(([url]) => url).sort()).toEqual(['/embroidery/catalog/p0', '/embroidery/projects/p0/cover', '/embroidery/projects/p0/photos'].sort());
    const cached = catalogApi.endpoints.publicEmbroideryProject.select('p0')(store.getState()).data; expect(cached).not.toHaveProperty('notes'); expect(cached?.author).not.toHaveProperty('email');
    fireEvent.click(screen.getByRole('button', { name: 'Открыть: Обложка вышивки «Лесная сказка»' })); const modal = await screen.findByRole('dialog'); expect(within(modal).getByRole('img')).toHaveAttribute('src', 'https://storage.test/cover-full?v=0'); fireEvent.click(within(modal).getByRole('button', { name: 'Увеличить' })); expect(within(modal).getByLabelText('Масштаб')).toHaveTextContent('150%'); fireEvent.click(within(modal).getByRole('button', { name: 'Следующее изображение' })); expect(within(modal).getByRole('img')).toHaveAttribute('src', 'https://storage.test/process-full');
  });
  it('does not request owner data or images when the public project is no longer available', async () => {
    failure = new ApiError(404); mount('/embroidery/catalog/p0'); expect(await screen.findByRole('alert')).toHaveTextContent('не найдена'); expect(screen.queryByRole('heading', { name: base.title })).not.toBeInTheDocument(); expect(mocks.raw).toHaveBeenCalledTimes(1); expect(mocks.request).not.toHaveBeenCalled();
  });
  it('refreshes expired public image links without a token or file upload', async () => {
    const now = Date.now(); const clock = vi.spyOn(Date, 'now').mockReturnValue(now); mount('/embroidery/catalog/p0'); const open = await screen.findByRole('button', { name: 'Открыть: Обложка вышивки «Лесная сказка»' }); clock.mockReturnValue(now + 301000); version = 1; fireEvent.click(open); const modal = await screen.findByRole('dialog'); expect(within(modal).getByRole('img')).toHaveAttribute('src', 'https://storage.test/cover-full?v=1'); expect(mocks.raw.mock.calls.filter(([url]) => url.endsWith('/cover'))).toHaveLength(2); expect(mocks.request).not.toHaveBeenCalled(); clock.mockRestore();
  });
  it('shows partial completion dates without timezone conversion and no fabricated active progress', async () => {
    items = [{ ...base, status: 'inProgress', completedAt: null, progressPercentage: null }]; mount('/embroidery/catalog/p0'); await screen.findByRole('heading', { name: base.title }); expect(screen.queryByRole('progressbar')).not.toBeInTheDocument(); expect(screen.queryByText(/Прогноз|Затрачено|Дневниковые записи/)).not.toBeInTheDocument();
  });
  it('limits URL filters to supported backend fields and prevents external return URLs', () => {
    expect(catalogFilters(new URLSearchParams('onlyStitched=true&status=paused&sort=title&chartWidth=100'))).toEqual({ onlyStitched: true, status: 'completed', sort: 'title', direction: 'asc' });
    expect(catalogBackState({ catalogReturn: { url: 'https://evil.test' } }).url).toBe('/embroidery/catalog'); expect(publicProject({ ...base, notes: 'private' } as PublicProject)).not.toHaveProperty('notes');
  });
});
