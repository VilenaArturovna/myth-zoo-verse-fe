import { statisticsFixture, forecastFixture } from './testFixtures';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import { api } from '@/app/api';
import { ApiError } from '@/auth/errors';
import MyEmbroideryPage from './MyEmbroideryPage';
import NewEmbroideryPage from './ProjectForm';
import EmbroideryProjectPage from './EmbroideryProjectPage';
import { statuses, type ProjectListItem, type ProjectSummary } from './model';

const mocks = vi.hoisted(() => ({ request: vi.fn(), raw: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { request: mocks.request, raw: mocks.raw } }));
const project: ProjectListItem = { id: 'project-1', title: 'Лесная сказка', status: 'inProgress', trackingMode: 'stitches', visibility: 'public', designer: { id: 'd1', name: 'Риолис' }, article: '123', completedAt: null, createdAt: '2026-01-01', updatedAt: '2026-01-01', isPinned: false, pinnedPosition: null, progressPercentage: null, cover: null, progressPercent: null, completedNormalizedStitches: null, lastEntryDate: null, coverThumbnailUrl: null };
let items: ProjectListItem[];
let hasPremium: boolean;
let summaryCounts: ProjectSummary['counts'] | null;
let saveError: ApiError | null;
let designerCreated: boolean;
let suggestions: { id: string; name: string }[];
let total: number | null;
const stores: ReturnType<typeof makeStore>[] = [];
function makeStore() { return configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: getDefault => getDefault().concat(api.middleware) }); }
beforeEach(() => {
  vi.clearAllMocks(); items = [project]; saveError = null; designerCreated = true; suggestions = []; total = null; hasPremium = false; summaryCounts = null;
  mocks.request.mockImplementation(async (url: string, options: RequestInit) => {
    if (url === '/embroidery/projects/my/summary') return {
      counts: summaryCounts ?? Object.fromEntries(statuses.map(status => [status, items.filter(item => item.status === status).length])),
      freeLimits: { planned: 5, inProgress: 5, paused: 5, abandoned: 5, completed: null }, hasPremium,
    };
    if (url.includes('/statistics?')) return statisticsFixture;
    if (url.includes('/forecast?')) return forecastFixture;
    if (/\/entries\?/.test(url)) return { data: [], total: 0, page: 1, limit: 24 };
    if (url.endsWith('/cover')) return null;
    if (url.endsWith('/photos')) return { data: [] };
    if (url.includes('/progress?')) return { asOf: '2026-11-28', timeZone: 'UTC', progress: { trackingMode: 'stitches', percentage: null, normalizedCompleted: '0', normalizedPlanned: null } };
    if (url.endsWith('/status-events')) return [];
    if (url.startsWith('/embroidery/projects/my?')) {
      const params = new URLSearchParams(url.split('?')[1]);
      const data = items.filter(item => item.status === params.get('status') && (!params.get('q') || item.title.includes(params.get('q')!)));
      const limit = Number(params.get('limit')), page = Number(params.get('page'));
      return { data: data.slice((page - 1) * limit, page * limit), total: total ?? data.length, page: Number(params.get('page')), limit: Number(params.get('limit')) };
    }
    if (url === '/embroidery/designers') return { designer: { id: 'd2', name: 'Новый дизайнер' }, created: designerCreated, suggestions };
    if (url === '/embroidery/projects') {
      if (saveError) throw saveError;
      const body = JSON.parse(options.body as string);
      const result = { ...project, ...body, id: 'created', designer: null, progressPercentage: body.status === 'completed' ? 100 : null };
      items.push(result); return result;
    }
    if (options.method === 'PATCH') {
      if (saveError) throw saveError;
      const body = JSON.parse(options.body as string); items = items.map(item => item.id === project.id ? { ...item, ...body } : item); return items.find(item => item.id === project.id);
    }
    return items.find(item => url.endsWith(item.id)) || project;
  });
  mocks.raw.mockResolvedValue({ data: [{ id: 'd1', name: 'Риолис' }], total: 1, page: 1, limit: 24 });
});
afterEach(() => { stores.forEach(store => store.dispatch(api.util.resetApiState())); stores.length = 0; });
function mount(path = '/embroidery/my') {
  const store = makeStore(); stores.push(store);
  return render(<Provider store={store}><MemoryRouter initialEntries={[path]}><Routes><Route path="/embroidery/my" element={<MyEmbroideryPage />} /><Route path="/embroidery/new" element={<NewEmbroideryPage />} /><Route path="/embroidery/projects/:id" element={<EmbroideryProjectPage />} /></Routes></MemoryRouter></Provider>);
}
function fill(label: string, value: string) { fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } }); }
function submit() { fireEvent.submit(screen.getByRole('form', { name: 'Новая вышивка' })); }
function newBody() { const call = mocks.request.mock.calls.find(([url]) => url === '/embroidery/projects'); return call ? JSON.parse(call[1].body) : undefined; }
function listCalls() { return mocks.request.mock.calls.filter(([url]) => url.startsWith('/embroidery/projects/my?')); }
function summaryCalls() { return mocks.request.mock.calls.filter(([url]) => url === '/embroidery/projects/my/summary'); }
async function newForm() { mount('/embroidery/new'); fill('Название *', 'Новая работа'); }

describe('personal embroidery catalog', () => {
  it('uses only the list thumbnail URL without any full-size or cover API requests', async () => {
    items = [{ ...project, coverThumbnailUrl: 'https://storage.test/list-thumbnail.webp' }];
    mount(); const image = await screen.findByRole('img', { name: `Обложка вышивки «${project.title}»` });
    expect(image).toHaveAttribute('src', 'https://storage.test/list-thumbnail.webp'); expect(image).toHaveAttribute('loading', 'lazy');
    expect(image.parentElement).toHaveClass('embroidery-cover'); expect(image.parentElement).toHaveClass('embroidery-cover-image');
    expect(mocks.request.mock.calls).toHaveLength(2); expect(mocks.request.mock.calls.every(([url]) => url.startsWith('/embroidery/projects/my'))).toBe(true);
  });
  it('coalesces failed thumbnails into one list refresh and never loops on new broken URLs', async () => {
    items = [project, { ...project, id: 'second', title: 'Вторая' }].map(item => ({ ...item, coverThumbnailUrl: `https://storage.test/${item.id}-expired` }));
    mount(); const expired = await screen.findAllByRole('img');
    items = items.map(item => ({ ...item, coverThumbnailUrl: `https://storage.test/${item.id}-fresh` }));
    expired.forEach(image => fireEvent.error(image));
    await waitFor(() => expect(screen.getAllByRole('img').every(image => image.getAttribute('src')?.endsWith('-fresh'))).toBe(true));
    expect(listCalls()).toHaveLength(2); expect(summaryCalls()).toHaveLength(1);
    screen.getAllByRole('img').forEach(image => fireEvent.error(image));
    await waitFor(() => expect(screen.queryAllByRole('img')).toHaveLength(0)); expect(listCalls()).toHaveLength(2);
  });
  it('does not loop when refreshed data contains the identical broken URL', async () => {
    items = [{ ...project, coverThumbnailUrl: 'https://storage.test/broken' }]; mount(); fireEvent.error(await screen.findByRole('img'));
    await waitFor(() => expect(listCalls()).toHaveLength(2)); expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: project.title })).toBeInTheDocument();
  });
  it('refetches a cached list when it is reopened after signed URLs expire', async () => {
    const clock = vi.spyOn(Date, 'now'); const now = Date.now(); clock.mockReturnValue(now);
    items = [{ ...project, coverThumbnailUrl: 'https://storage.test/old-thumbnail' }]; const view = mount(); await screen.findByRole('img');
    const store = stores.at(-1)!; view.unmount(); clock.mockReturnValue(now + 301000);
    items = [{ ...project, coverThumbnailUrl: 'https://storage.test/new-thumbnail' }];
    render(<Provider store={store}><MemoryRouter initialEntries={['/embroidery/my']}><MyEmbroideryPage /></MemoryRouter></Provider>);
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/new-thumbnail'));
    expect(listCalls()).toHaveLength(2); expect(mocks.request.mock.calls.some(([url]) => url.endsWith('/cover'))).toBe(false); clock.mockRestore();
  });
  it('renders the server progress and indicator without deriving it from quantities', async () => {
    items = [{ ...project, progressPercent: 42.125, totalCrosses: 10, completedNormalizedStitches: '999', lastEntryDate: '2026-11-28' }];
    mount(); await screen.findByText('Готовность: 42.125%');
    expect(screen.getByRole('progressbar', { name: `Готовность «${project.title}»` })).toHaveAttribute('value', '42.125');
    expect(screen.getByText('Вышито: 999 норм. крестиков')).toBeInTheDocument();
    expect(screen.getByText('28.11.2026')).toHaveAttribute('datetime', '2026-11-28');
  });
  it('renders a known zero progress and zero stitches', async () => {
    items = [{ ...project, progressPercent: 0, completedNormalizedStitches: '0' }];
    mount(); await screen.findByText('Готовность: 0%');
    expect(screen.getByRole('progressbar')).toHaveAttribute('value', '0');
    expect(screen.getByText('Вышито: 0 норм. крестиков')).toBeInTheDocument();
  });
  it('omits unknown metrics and never falls back to a creation date or legacy percentage', async () => {
    items = [{ ...project, progressPercentage: 75 }]; mount(); await screen.findByRole('heading', { name: project.title });
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/Готовность:|Вышито:|Последняя запись:|01.01.2026/)).not.toBeInTheDocument();
  });
  it('tolerates calculated fields missing from a list response', async () => {
    const { progressPercent: _progress, completedNormalizedStitches: _stitches, lastEntryDate: _date, ...legacy } = project;
    void _progress; void _stitches; void _date;
    items = [legacy as ProjectListItem]; mount(); await screen.findByRole('heading', { name: project.title });
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument(); expect(screen.queryByText(/Вышито:|Последняя запись:/)).not.toBeInTheDocument();
  });
  it('shows 100% for completed work even when the returned progress is unknown', async () => {
    items = [{ ...project, status: 'completed' }]; mount('/embroidery/my?status=completed');
    await screen.findByText('Готовность: 100%'); expect(screen.getByRole('progressbar')).toHaveAttribute('value', '100');
  });
  it('does not show normalized crosses for percentage tracking even if a volume is returned', async () => {
    items = [{ ...project, trackingMode: 'percentage', progressPercent: 12.3456, completedNormalizedStitches: '123' }];
    mount(); await screen.findByText('Готовность: 12.3456%'); expect(screen.queryByText(/Вышито:/)).not.toBeInTheDocument();
  });
  it('preserves all digits of large exact normalized stitch strings', async () => {
    items = [{ ...project, completedNormalizedStitches: '9007199254740993123456789' }];
    mount(); const text = await screen.findByText(/Вышито:/);
    expect(text.textContent?.replace(/\s/g, '')).toBe('Вышито:9007199254740993123456789норм.крестиков');
  });
  it('uses independent summary counts for all statuses and shows backend free limits', async () => {
    summaryCounts = { inProgress: 3, planned: 5, paused: 1, abandoned: 2, completed: 42 };
    mount(); const tabs = within(screen.getByRole('navigation', { name: 'Статусы вышивок' }));
    await tabs.findByRole('button', { name: 'В процессе 3 из 5' });
    for (const name of ['Запланированные 5 из 5', 'Приостановленные 1 из 5', 'Прекращённые 2 из 5', 'Завершённые 42']) expect(tabs.getByRole('button', { name })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Добавить вышивку' })).toHaveAttribute('href', '/embroidery/new');
    fill('Поиск по названию, дизайнеру или артикулу', 'нет'); fireEvent.click(screen.getByRole('button', { name: 'Найти' })); await screen.findByText('Ничего не найдено');
    fireEvent.click(tabs.getByRole('button', { name: 'Запланированные 5 из 5' })); await screen.findByText('Ничего не найдено');
    expect(tabs.getByRole('button', { name: 'В процессе 3 из 5' })).toBeInTheDocument(); expect(summaryCalls()).toHaveLength(1);
  });
  it('does not present free limits as active for premium users', async () => {
    hasPremium = true; mount(); const tabs = within(screen.getByRole('navigation', { name: 'Статусы вышивок' }));
    await tabs.findByRole('button', { name: 'В процессе 1' }); expect(tabs.queryByText(/из 5/)).not.toBeInTheDocument();
  });
  it('does not invent zero counters while summary is loading', async () => {
    const request = mocks.request.getMockImplementation()!;
    let resolveSummary!: (value: ProjectSummary) => void;
    mocks.request.mockImplementation((url, options) => url.endsWith('/summary') ? new Promise<ProjectSummary>(resolve => { resolveSummary = resolve; }) : request(url, options));
    mount(); await screen.findByRole('heading', { name: project.title });
    const tabs = screen.getByRole('navigation', { name: 'Статусы вышивок' });
    expect(tabs).toHaveAttribute('aria-busy', 'true'); expect(within(tabs).getAllByText('…')).toHaveLength(5);
    resolveSummary({ counts: { inProgress: 1, planned: 0, paused: 0, abandoned: 0, completed: 0 }, freeLimits: { inProgress: 5, planned: 5, paused: 5, abandoned: 5, completed: null }, hasPremium: false });
    await screen.findByRole('button', { name: 'В процессе 1 из 5' });
  });
  it('keeps the list and status switching functional when summary fails and allows retry', async () => {
    const request = mocks.request.getMockImplementation()!;
    mocks.request.mockImplementation((url, options) => url.endsWith('/summary') ? Promise.reject(new ApiError(0)) : request(url, options));
    mount(); await screen.findByRole('heading', { name: project.title });
    expect(await screen.findByText('Не удалось загрузить счётчики вышивок')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'В процессе —' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Приостановленные —' })); await screen.findByText('Здесь пока нет вышивок');
    mocks.request.mockImplementation(request); fireEvent.click(screen.getByRole('button', { name: 'Повторить' })); await screen.findByRole('button', { name: 'В процессе 1 из 5' });
  });
  it('keeps server order, server pagination and a single summary with many cards', async () => {
    items = Array.from({ length: 25 }, (_, index) => ({ ...project, id: `p-${index}`, title: `Работа ${25 - index}`, progressPercent: 50, completedNormalizedStitches: '250', lastEntryDate: '2026-01-02' }));
    mount('/embroidery/my?sort_inProgress=title');
    await screen.findByRole('heading', { name: 'Работа 25' });
    expect(screen.getAllByRole('article').map(card => within(card).getByRole('heading').textContent)).toEqual(items.slice(0, 24).map(item => item.title));
    expect(listCalls()[0][0]).toContain('sort=title'); expect(listCalls()[0][0]).toContain('direction=asc');
    expect(mocks.request.mock.calls).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Далее' })); await screen.findByRole('heading', { name: 'Работа 1' });
    expect(screen.getAllByRole('article')).toHaveLength(1); expect(listCalls().at(-1)?.[0]).toContain('page=2'); expect(summaryCalls()).toHaveLength(1);
    expect(mocks.request.mock.calls.some(([url]) => /\/(progress|statistics)(?:\?|$)/.test(url))).toBe(false);
  });
  it('keeps the placeholder when cover metadata exists but the thumbnail URL is null', async () => {
    items = [{ ...project, cover: { id: 'cover-1', type: 'personal', width: 800, height: 600, mimeType: 'image/webp', uploadedAt: '2026-01-01' } }];
    mount(); await screen.findByRole('heading', { name: project.title });
    expect(screen.queryByRole('img', { name: /Обложка вышивки/ })).not.toBeInTheDocument();
    expect(mocks.request.mock.calls.filter(([url]) => url.endsWith('/cover'))).toHaveLength(0);
    expect(mocks.request.mock.calls).toHaveLength(2);
  });
  it('loads one paginated list and one shared summary, without per-card requests or statistics', async () => {
    mount(); await screen.findByRole('heading', { name: project.title });
    expect(listCalls()).toHaveLength(1); expect(mocks.request.mock.calls).toHaveLength(2); expect(mocks.raw).not.toHaveBeenCalled();
    expect(screen.queryByText(/Готовность:/)).not.toBeInTheDocument(); expect(screen.queryByText(/Добавить отчёт/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Лесная сказка/ })); await screen.findByText('Учёт прогресса');
  });
  it('switches statuses and shows an empty section', async () => {
    mount(); await screen.findByRole('heading', { name: project.title }); fireEvent.click(screen.getByRole('button', { name: /Приостановленные/ }));
    expect(await screen.findByText('Здесь пока нет вышивок')).toBeInTheDocument(); expect(screen.getByRole('button', { name: /Приостановленные/ })).toHaveAttribute('aria-pressed', 'true');
  });
  it('submits search once and retains separate sorting for each status', async () => {
    mount(); await screen.findByRole('heading', { name: project.title });
    fill('Поиск по названию, дизайнеру или артикулу', 'нет'); expect(listCalls()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Найти' })); await screen.findByText('Ничего не найдено');
    fill('Сортировка', 'title'); await waitFor(() => expect(listCalls().at(-1)?.[0]).toContain('sort=title'));
    fireEvent.click(screen.getByRole('button', { name: /Завершённые/ })); expect(screen.getByLabelText('Сортировка')).toHaveValue('completedAt');
    fireEvent.click(screen.getByRole('button', { name: /В процессе/ })); expect(screen.getByLabelText('Сортировка')).toHaveValue('title'); expect(screen.getByLabelText('Поиск по названию, дизайнеру или артикулу')).toHaveValue('нет');
  });
  it('uses server pagination', async () => {
    total = 30; mount(); await screen.findByRole('heading', { name: project.title }); fireEvent.click(screen.getByRole('button', { name: 'Далее' }));
    await waitFor(() => expect(listCalls().at(-1)?.[0]).toContain('page=2'));
  });
  it('pins and unpins through PATCH and refreshes the list', async () => {
    mount(); await screen.findByRole('heading', { name: project.title }); fireEvent.click(screen.getByRole('button', { name: 'Закрепить' }));
    await screen.findByRole('button', { name: 'Открепить' }); expect(listCalls().length).toBeGreaterThan(1);
    expect(summaryCalls()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Открепить' })); await screen.findByRole('button', { name: 'Закрепить' });
    const patches = mocks.request.mock.calls.filter(([, options]) => options.method === 'PATCH');
    expect(JSON.parse(patches[0][1].body)).toEqual({ isPinned: true, pinnedPosition: null }); expect(JSON.parse(patches[1][1].body).isPinned).toBe(false);
  });
  it('changes a pinned position through the single-project API', async () => {
    items = [{ ...project, isPinned: true }]; mount(); await screen.findByRole('heading', { name: project.title });
    fill('Позиция в закреплённых', '2'); fireEvent.click(screen.getByRole('button', { name: 'Сохранить порядок', hidden: true }));
    await waitFor(() => expect(mocks.request.mock.calls.some(([, options]) => options.body === JSON.stringify({ isPinned: true, pinnedPosition: 2 }))).toBe(true));
  });
  it('shows safe list errors with a retry', async () => {
    const request = mocks.request.getMockImplementation()!; mocks.request.mockImplementation((url, options) => url.includes('/my?') ? Promise.reject(new ApiError(0)) : request(url, options)); mount(); expect(await screen.findByRole('alert')).toHaveTextContent('соединение'); expect(screen.getByRole('button', { name: 'Повторить' })).toBeInTheDocument();
  });
});

describe('creation form and real RTK Query integration', () => {
  it('invalidates the cached summary after creation and shows updated counters on return', async () => {
    mount(); await screen.findByRole('button', { name: 'Запланированные 0 из 5' });
    fireEvent.click(screen.getByRole('link', { name: 'Добавить вышивку' })); fill('Название *', 'Новая работа'); submit();
    await screen.findByText('Учёт прогресса'); fireEvent.click(screen.getByRole('link', { name: '← Мои вышивки' }));
    await screen.findByRole('button', { name: 'Запланированные 1 из 5' }); expect(summaryCalls()).toHaveLength(2);
  });
  it('requires the title, keeps defaults and performs no initial designer requests', () => {
    mount('/embroidery/new'); submit(); expect(screen.getByRole('alert')).toHaveTextContent('название'); expect(newBody()).toBeUndefined(); expect(mocks.raw).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Статус')).toHaveValue('planned'); expect(screen.getByLabelText('Способ учёта прогресса')).toHaveValue('stitches'); expect(screen.getByLabelText('Публичность')).toHaveValue('public');
    expect(screen.queryByLabelText('Начальная готовность, %')).not.toBeInTheDocument();
  });
  it('creates a project and opens the cached detail without an additional GET', async () => {
    await newForm(); submit(); await screen.findByText('Учёт прогресса');
    expect(newBody()).toMatchObject({ title: 'Новая работа', status: 'planned', visibility: 'public', trackingMode: 'stitches' });
    expect(mocks.request.mock.calls.filter(([url]) => url === '/embroidery/projects/created')).toHaveLength(0);
  });
  it('preserves empty plans on blur, accepts zero, and rejects negative/fractional input', async () => {
    await newForm(); const input = screen.getByLabelText('Крестики', { exact: true });
    fireEvent.blur(input); expect(input).toHaveValue(''); fireEvent.change(input, { target: { value: '0' } }); fireEvent.focus(input); expect((input as HTMLInputElement).selectionEnd).toBe(1);
    fireEvent.change(input, { target: { value: '25' } }); fireEvent.change(input, { target: { value: '-1' } }); expect(input).toHaveValue('25'); fireEvent.change(input, { target: { value: '1.5' } }); expect(input).toHaveValue('25');
    fireEvent.change(input, { target: { value: '' } }); fireEvent.blur(input); submit(); await screen.findByText('Учёт прогресса'); expect(newBody()).not.toHaveProperty('totalCrosses');
  });
  it('sends stitches, initial progress, time and optional characteristics', async () => {
    await newForm(); fill('Крестики', '1000'); fill('Статус', 'inProgress');
    const initial = screen.getByText('Уже вышито').parentElement!; fireEvent.change(within(initial).getByLabelText('Крестики'), { target: { value: '150' } });
    fill('Затрачено часов', '2'); fill('Затрачено минут', '5'); fill('Каунт', '16.5'); fill('Описание', 'Тихий лес'); submit(); await screen.findByText('Учёт прогресса');
    expect(newBody()).toMatchObject({ totalCrosses: 1000, initialCrosses: 150, initialMinutes: 125, fabricCount: '16.5', description: 'Тихий лес' });
  });
  it('switches to percentage tracking without sending retained stitch fields', async () => {
    await newForm(); fill('Крестики', '1000'); fill('Статус', 'inProgress'); fill('Способ учёта прогресса', 'percentage');
    expect(screen.queryByText('Объём работы')).not.toBeInTheDocument(); fill('Начальная готовность, %', '12.3456'); submit(); await screen.findByText('Учёт прогресса');
    expect(newBody().initialPercentage).toBe('12.3456'); expect(newBody()).not.toHaveProperty('totalCrosses');
  });
  it.each([['year', '2012'], ['month', '2012-07'], ['day', '2012-07-18']])('creates historical completed work with %s precision', async (precision, date) => {
    await newForm(); fill('Статус', 'completed'); fill('Точность даты', precision); fill('Дата завершения', date); submit(); await screen.findByText('Готовность: 100%'); expect(newBody().completedAt).toBe(date);
  });
  it('saves a private project', async () => { await newForm(); fill('Публичность', 'private'); expect(screen.getByText('Проект будет виден только вам.')).toBeInTheDocument(); submit(); await screen.findByText('Учёт прогресса'); expect(newBody().visibility).toBe('private'); });
  it.each([new ApiError(409, 'EMBROIDERY_STATUS_LIMIT_REACHED'), new ApiError(0), new ApiError(401), new ApiError(400)])('keeps entered fields on save error %j', async error => {
    await newForm(); saveError = error; fill('Личные заметки', 'Сохранить заметку'); fill('Каунт', '18.25'); submit();
    expect(await screen.findByRole('alert')).toHaveTextContent(error.code ? 'лимит' : error.status === 401 ? 'Войдите' : error.status === 400 ? 'Проверьте' : 'соединение');
    expect(screen.getByLabelText('Название *')).toHaveValue('Новая работа'); expect(screen.getByLabelText('Личные заметки')).toHaveValue('Сохранить заметку'); expect(screen.getByLabelText('Каунт')).toHaveValue('18.25');
  });
  it('selects an existing designer by ID', async () => {
    await newForm(); fireEvent.focus(screen.getByLabelText('Дизайнер / производитель')); fireEvent.click(await screen.findByRole('button', { name: 'Риолис' })); submit(); await screen.findByText('Учёт прогресса'); expect(newBody().designerId).toBe('d1');
  });
  it.each([true, false])('adds or reuses a designer and shows backend suggestions (created=%s)', async created => {
    await newForm(); designerCreated = created; suggestions = [{ id: 'similar', name: 'Похожий дизайнер' }]; fill('Дизайнер / производитель', 'Новый дизайнер');
    const add = screen.getByRole('button', { name: 'Добавить «Новый дизайнер»' }); await waitFor(() => expect(add).toBeEnabled()); fireEvent.click(add);
    expect(await screen.findByText(created ? 'Дизайнер добавлен.' : 'Такой дизайнер уже есть — выбран из справочника.')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Похожий дизайнер' })).toBeInTheDocument();
    submit(); await screen.findByText('Учёт прогресса'); expect(newBody().designerId).toBe('d2');
  });
});
