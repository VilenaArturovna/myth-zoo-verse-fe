import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { api } from '@/app/api';
import { ApiError } from '@/auth/errors';
import { ProjectDiary } from './ProjectDiary';
import { ProjectForecast } from './ProjectForecast';
import { StatisticsPanel } from './StatisticsPanel';
import { ProjectProgress } from './ProjectProgress';
import EmbroideryStatisticsPage from './EmbroideryStatisticsPage';
import { embroideryApi } from './api';
import { statisticsFixture, forecastFixture } from './testFixtures';
import { calendarToday, userTimeZone, type StatusEvent } from './lifecycle';
import type { Entry } from './diaryModel';
import type { Project, Status } from './model';
import type { StatisticsResponse, ForecastResponse } from './analyticsModel';

const mocks = vi.hoisted(() => ({ request: vi.fn(), raw: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { request: mocks.request, raw: mocks.raw } }));
let project: Project;
let entries: Entry[];
let events: StatusEvent[];
let stats: StatisticsResponse;
let forecast: ForecastResponse;
let percentage: string | null;
let error: ApiError | null;
const entry: Entry = { id: 'e1', reportDate: '2020-01-11', deltaCrosses: 100, deltaHalfCrosses: 2, deltaPetits: 3, deltaBeads: 4, deltaBackstitch: 5, minutes: 125, createdAt: '2020-01-11T10:00:00Z', updatedAt: '2020-01-11T10:00:00Z' };
const stores: ReturnType<typeof makeStore>[] = [];
function makeStore() { return configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: getDefault => getDefault().concat(api.middleware) }); }
beforeAll(() => { HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); }; HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); }; });
beforeEach(() => {
  vi.clearAllMocks(); project = { id: 'p', title: 'Лес', status: 'inProgress', trackingMode: 'stitches', visibility: 'private', designer: null, startedAt: '2020-01-10', completedAt: null, createdAt: '', updatedAt: '', cover: null, isPinned: false, pinnedPosition: null, progressPercentage: null };
  entries = [entry]; stats = structuredClone(statisticsFixture); forecast = structuredClone(forecastFixture); percentage = '35.0000'; error = null;
  events = [{ id: 's0', projectId: 'p', sequence: 0, previousStatus: null, newStatus: 'inProgress', effectiveDate: '2020-01-10' }];
  mocks.request.mockImplementation(async (url: string, options: RequestInit) => {
    const path = url.split('?')[0];
    if (options.method === 'GET') {
      if (path.endsWith('/status-events')) return events;
      if (path.endsWith('/progress')) return { progress: { trackingMode: project.trackingMode, percentage, normalizedCompleted: '9007199254740993123', normalizedPlanned: null, remainingNormalized: '7', completedStitches: { crosses: '9007199254740993123', halfCrosses: '2', petits: '3', beads: '4', backstitch: '5' } } };
      if (path.endsWith('/statistics') || path.endsWith('/statistics/my')) return stats;
      if (path.endsWith('/forecast')) return forecast;
      if (path.endsWith('/entries')) {
        const page = Number(new URLSearchParams(url.split('?')[1]).get('page'));
        return { data: entries.slice((page - 1) * 24, page * 24), total: entries.length, page, limit: 24 };
      }
      if (path.endsWith('/my/summary')) return { counts: { inProgress: 1, planned: 0, paused: 0, abandoned: 0, completed: 0 }, freeLimits: { inProgress: 5, planned: 5, paused: 5, abandoned: 5, completed: null }, hasPremium: false };
      if (path.endsWith('/my')) return { data: [], total: 0, page: 1, limit: 24 };
      return project;
    }
    if (error) throw error;
    if (options.method === 'DELETE') { entries = entries.filter(row => !path.endsWith(`/${row.id}`)); return undefined; }
    const input = JSON.parse(options.body as string);
    if (options.method === 'PATCH') { entries = entries.map(row => path.endsWith(`/${row.id}`) ? { ...row, ...input } : row); return entries.find(row => path.endsWith(`/${row.id}`)); }
    const created = { ...entry, ...input, id: `created-${entries.length}` }; entries = [created, ...entries]; return created;
  });
});
afterEach(() => { stores.forEach(store => store.dispatch(api.util.resetApiState())); stores.length = 0; });
function mount(content = <ProjectDiary project={project} />) {
  const store = makeStore(); stores.push(store); render(<Provider store={store}><MemoryRouter>{content}</MemoryRouter></Provider>); return store;
}
const mutations = () => mocks.request.mock.calls.filter(([, options]) => options.method !== 'GET');
const body = () => JSON.parse(mutations().at(-1)![1].body);
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
async function openCreate() { mount(); await screen.findByRole('button', { name: 'Добавить запись' }); fireEvent.click(screen.getByRole('button', { name: 'Добавить запись' })); await waitFor(() => expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeEnabled()); return screen.getByRole('dialog'); }

describe('diary entry workflow through RTK Query', () => {
  it('creates all five increments and time, without an accumulated total or normalization', async () => {
    await openCreate(); expect(screen.getByLabelText('Дата записи')).toHaveValue(calendarToday());
    for (const [label, value] of [['Крестики', '1'], ['Полукрестики', '2'], ['Петиты', '3'], ['Бисер', '4'], ['Бэкстич', '5'], ['Часы', '2'], ['Минуты', '15']]) fill(label, value);
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить запись' })); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body()).toEqual({ timeZone: userTimeZone(), reportDate: calendarToday(), deltaCrosses: 1, deltaHalfCrosses: 2, deltaPetits: 3, deltaBeads: 4, deltaBackstitch: 5, minutes: 135 });
    expect(mutations()[0][0]).toBe('/embroidery/projects/p/entries');
  });
  it('allows a time-only entry and preserves unknown time separately from explicit zero', async () => {
    await openCreate(); fill('Часы', '1'); fireEvent.click(screen.getByRole('button', { name: 'Сохранить запись' })); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); expect(body()).toMatchObject({ deltaCrosses: 0, minutes: 60 });
    fireEvent.click(screen.getByRole('button', { name: 'Добавить запись' })); fill('Часы', '0'); fireEvent.click(screen.getByRole('button', { name: 'Сохранить запись' })); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); expect(body().minutes).toBe(0);
  });
  it('creates an exact percentage delta and prevents total progress above 100%', async () => {
    project.trackingMode = 'percentage'; await openCreate(); expect(screen.queryByLabelText('Крестики')).not.toBeInTheDocument(); fill('Прирост готовности, п. п.', '65.0001'); expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeDisabled();
    fill('Прирост готовности, п. п.', '4.1234'); fireEvent.click(screen.getByRole('button', { name: 'Сохранить запись' })); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body()).toEqual({ timeZone: userTimeZone(), reportDate: calendarToday(), deltaPercentage: '4.1234', minutes: null });
  });
  it('disables saving for future dates and full historical pauses, while allowing same-day transitions', async () => {
    events.push({ id: 's1', projectId: 'p', sequence: 1, previousStatus: 'inProgress', newStatus: 'paused', effectiveDate: '2020-01-12' }, { id: 's2', projectId: 'p', sequence: 2, previousStatus: 'paused', newStatus: 'inProgress', effectiveDate: '2020-01-15' });
    await openCreate(); fill('Дата записи', '2020-01-13'); expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeDisabled(); fill('Дата записи', '2999-01-01'); expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeDisabled();
    for (const date of ['2020-01-12', '2020-01-15']) { fill('Дата записи', date); expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeEnabled(); }
  });
  it('cannot save while history is unavailable', async () => {
    const original = mocks.request.getMockImplementation()!; mocks.request.mockImplementation((url, options) => url.endsWith('/status-events') ? Promise.reject(new ApiError(0)) : original(url, options));
    mount(); fireEvent.click(screen.getByRole('button', { name: 'Добавить запись' })); await screen.findByText(/История статусов ещё не проверена/); expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeDisabled();
  });
  it('groups separate same-day entries and keeps newest dates above older dates without per-row requests', async () => {
    entries = [entry, { ...entry, id: 'e2' }, { ...entry, id: 'e3', reportDate: '2020-01-12' }]; mount(); await screen.findByRole('region', { name: 'Записи за 12.01.2020' });
    const groups = screen.getAllByRole('region', { name: /Записи за/ }); expect(groups.map(group => group.getAttribute('aria-label'))).toEqual(['Записи за 12.01.2020', 'Записи за 11.01.2020']);
    expect(within(groups[1]).getAllByRole('button', { name: 'Удалить' })).toHaveLength(2); expect(mocks.request).toHaveBeenCalledTimes(1);
  });
  it.each(['planned', 'paused', 'abandoned', 'completed'] as Status[])('allows reading but no mutations for %s', async status => {
    project.status = status; mount(); await screen.findByRole('region', { name: 'Записи за 11.01.2020' });
    for (const name of ['Добавить запись', 'Редактировать запись', 'Удалить']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(mutations()).toHaveLength(0);
  });
  it('edits increments and removes the recorded time with a minimal PATCH', async () => {
    mount(); fireEvent.click(await screen.findByRole('button', { name: 'Редактировать запись' })); await waitFor(() => expect(screen.getByRole('button', { name: 'Сохранить запись' })).toBeEnabled());
    expect(screen.getByLabelText('Крестики')).toHaveValue('100'); expect(screen.getByLabelText('Часы')).toHaveValue('2'); expect(screen.getByLabelText('Минуты')).toHaveValue('5');
    fill('Крестики', '150'); fill('Часы', ''); fill('Минуты', ''); fireEvent.click(screen.getByRole('button', { name: 'Сохранить запись' })); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mutations()[0][1].method).toBe('PATCH'); expect(body()).toEqual({ timeZone: userTimeZone(), deltaCrosses: 150, minutes: null });
  });
  it('requires deletion confirmation and invalidates all related subscribed queries after a 204', async () => {
    const store = mount(); fireEvent.click(await screen.findByRole('button', { name: 'Удалить' })); const modal = screen.getByRole('dialog'); expect(within(modal).getByText(/Остальные записи и фотографии/)).toBeInTheDocument(); expect(mutations()).toHaveLength(0);
    const subscriptions = [store.dispatch(embroideryApi.endpoints.embroideryProgress.initiate({ id: 'p', timeZone: userTimeZone() })), store.dispatch(embroideryApi.endpoints.embroideryProjectStatistics.initiate({ id: 'p', params: { period: 'month', timeZone: userTimeZone() } })), store.dispatch(embroideryApi.endpoints.embroideryProjectForecast.initiate({ id: 'p', timeZone: userTimeZone() })), store.dispatch(embroideryApi.endpoints.embroideryProjects.initiate({ status: 'inProgress', page: 1, limit: 24 })), store.dispatch(embroideryApi.endpoints.embroideryProjectSummary.initiate()), store.dispatch(embroideryApi.endpoints.myEmbroideryStatistics.initiate({ period: 'month', timeZone: userTimeZone() }))];
    await Promise.all(subscriptions); const before = mocks.request.mock.calls.length;
    fireEvent.click(within(modal).getByRole('button', { name: 'Удалить запись' })); await screen.findByText('Записей пока нет.');
    expect(mutations()[0][1].method).toBe('DELETE'); expect(mutations()[0][0]).toContain('/entries/e1?timeZone=');
    await waitFor(() => expect(mocks.request.mock.calls.slice(before).filter(([, options]) => options.method === 'GET')).toHaveLength(8)); subscriptions.forEach(subscription => subscription.unsubscribe());
  });
  it('retains edits and displays a safe backend message after rejection', async () => {
    await openCreate(); fill('Крестики', '321'); error = new ApiError(400, undefined, 'Дата записи попадает вне периода работы над проектом'); fireEvent.click(screen.getByRole('button', { name: 'Сохранить запись' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Дата записи попадает вне периода'); expect(screen.getByLabelText('Крестики')).toHaveValue('321');
  });
  it('uses paginated list requests without entry-detail requests per row', async () => {
    entries = Array.from({ length: 25 }, (_, index) => ({ ...entry, id: `e-${index}` })); mount();
    await screen.findByRole('navigation', { name: 'Страницы дневника' }); expect(screen.getAllByRole('button', { name: 'Редактировать запись' })).toHaveLength(24);
    fireEvent.click(screen.getByRole('button', { name: 'Далее' })); await waitFor(() => expect(screen.getAllByRole('button', { name: 'Редактировать запись' })).toHaveLength(1));
    expect(mocks.request.mock.calls.at(-1)![0]).toContain('page=2'); expect(mocks.request).toHaveBeenCalledTimes(2);
  });
  it('blocks duplicate creation and keeps the modal open during saving', async () => {
    await openCreate(); const original = mocks.request.getMockImplementation()!; let finish!: () => void;
    mocks.request.mockImplementation((url, options) => options.method === 'POST' ? new Promise(resolve => { finish = () => resolve(original(url, options)); }) : original(url, options));
    const form = screen.getByRole('form', { name: 'Добавить запись' }); fireEvent.submit(form); fireEvent.submit(form);
    await waitFor(() => expect(mutations()).toHaveLength(1)); expect(screen.getByRole('button', { name: 'Сохраняем…' })).toBeDisabled();
    finish(); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('server statistics, progress and forecasts', () => {
  it('shows exact remaining and actual quantities from progress, including completed projects', async () => {
    project.status = 'completed'; mount(<ProjectProgress project={project} />); await screen.findByText('Осталось: 7 норм. крестиков'); expect(screen.getByText('Готовность: 100%')).toBeInTheDocument();
    const value = screen.getByText('Крестики, вышито').nextSibling; expect(value?.textContent?.replace(/\s/g, '')).toBe('9007199254740993123');
  });
  it('shows server period statistics, zero time, speed and missing-data indicators', async () => {
    stats.summary.hasEntries = true; stats.summary.entryCount = '3'; stats.summary.hourlySpeed = { rate: { value: '125.5000', numerator: '251', denominator: '2' }, reason: null };
    mount(<StatisticsPanel projectId="p" />); await screen.findByText('125,5'); expect(screen.getByText('0 ч 0 мин')).toBeInTheDocument(); expect(screen.getByText('Нет данных')).toBeInTheDocument();
    fill('Период', 'range'); fill('С', '2020-01-10'); fill('По', '2020-01-20'); fireEvent.click(screen.getByRole('button', { name: 'Показать' })); await waitFor(() => expect(mocks.request.mock.calls.at(-1)![0]).toContain('from=2020-01-10'));
    expect(mocks.request.mock.calls.at(-1)![0]).toContain('to=2020-01-20'); expect(mocks.request.mock.calls.at(-1)![0]).not.toContain('date=');
  });
  it('shows two approximate forecasts for quantitative work', async () => {
    forecast.project = { ...forecast.project, reason: null, date: '2027-01-15' }; forecast.user = { ...forecast.user, reason: null, date: '2027-02-20' };
    mount(<ProjectForecast project={project} />); expect(await screen.findByText('15.01.2027')).toBeInTheDocument(); expect(screen.getByText('20.02.2027')).toBeInTheDocument();
  });
  it('shows only its own forecast and no stitch speed for a percentage project', async () => {
    project.trackingMode = 'percentage'; mount(<><ProjectForecast project={project} /><StatisticsPanel projectId="p" percentage /></>);
    await screen.findByText('Пока недостаточно данных для прогноза'); expect(screen.queryByText('По общему темпу за последние 30 дней')).not.toBeInTheDocument(); expect(screen.queryByText(/Скорость, норм/)).not.toBeInTheDocument();
  });
  it('shows insufficient data and zero-rate explanations instead of fake dates', async () => {
    forecast.user.reason = 'zero_rate'; mount(<ProjectForecast project={project} />); await screen.findByText('Пока недостаточно данных для прогноза'); expect(screen.getByText(/темп равен нулю/)).toBeInTheDocument(); expect(document.querySelector('time')).toBeNull();
  });
  it.each(['planned', 'paused', 'abandoned', 'completed'] as Status[])('does not request or display a forecast for %s', status => { project.status = status; mount(<ProjectForecast project={project} />); expect(screen.queryByRole('region', { name: 'Прогноз завершения' })).not.toBeInTheDocument(); expect(mocks.request).not.toHaveBeenCalled(); });
  it('uses the user statistics endpoint and preserves exact strings in period dynamics', async () => {
    stats.summary.normalizedStitches = '9007199254740993123'; stats.buckets = [{ ...stats.summary, periodStart: '2026-11-01' }]; mount(<EmbroideryStatisticsPage />);
    await screen.findByText('Нормализованные крестики'); expect(mocks.request.mock.calls[0][0]).toContain('/embroidery/statistics/my?');
    expect(screen.getByText('Нормализованные крестики').nextSibling?.textContent?.replace(/\s/g, '')).toBe('9007199254740993123'); expect(screen.getByText('01.11.2026', { selector: 'time' })).toBeInTheDocument();
  });
});
