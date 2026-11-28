import { statisticsFixture, forecastFixture } from './testFixtures';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import { api } from '@/app/api';
import { ApiError } from '@/auth/errors';
import EmbroideryProjectPage from './EmbroideryProjectPage';
import { embroideryApi } from './api';
import { calendarToday, userTimeZone, type ProgressResponse, type StatusEvent } from './lifecycle';
import type { Project, Status } from './model';

const mocks = vi.hoisted(() => ({ request: vi.fn(), raw: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { request: mocks.request, raw: mocks.raw } }));
const base: Project = { id: 'p1', title: 'Лесная сказка', status: 'inProgress', trackingMode: 'stitches', visibility: 'private', designer: { id: 'd1', name: 'Риолис' }, article: 'ЛС-123', completedAt: null, startedAt: '2020-01-10', createdAt: '2020-01-01', updatedAt: '2020-01-10', isPinned: false, pinnedPosition: null, progressPercentage: null, cover: null, technique: 'Крест', chartWidth: 100, chartHeight: 200, fabricType: 'Аида', fabricCount: '18.2500', patternType: 'electronic', totalCrosses: null, totalHalfCrosses: 0, initialCrosses: 12, initialMinutes: 125, description: 'Тихий лес', notes: 'Личные подробности' };
const initialEvent = (status: Status = 'inProgress'): StatusEvent => ({ id: 'e0', projectId: 'p1', sequence: 0, previousStatus: null, newStatus: status, effectiveDate: status === 'planned' || status === 'completed' ? null : '2020-01-10' });
let project: Project;
let history: StatusEvent[];
let progress: ProgressResponse;
let failure: ApiError | null;
const stores: ReturnType<typeof makeStore>[] = [];
function makeStore() { return configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: getDefault => getDefault().concat(api.middleware) }); }
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
beforeEach(() => {
  vi.clearAllMocks(); project = { ...base }; history = [initialEvent()]; failure = null;
  progress = { asOf: '2026-11-28', timeZone: 'UTC', progress: { trackingMode: 'stitches', percentage: '25.0000', normalizedCompleted: '1200', normalizedPlanned: '4800' } };
  mocks.request.mockImplementation(async (url: string, options: RequestInit) => {
    const path = url.split('?')[0];
    const method = options.method;
    if (url.includes('/statistics?')) return statisticsFixture;
    if (url.includes('/forecast?')) return forecastFixture;
    if (/\/entries\?/.test(url)) return { data: [], total: 0, page: 1, limit: 24 };
    if (method === 'GET') {
      if (path.endsWith('/cover')) return null;
      if (path.endsWith('/photos')) return { data: [] };
      if (path.endsWith('/progress')) return progress;
      if (path.endsWith('/status-events')) return history;
      if (path.endsWith('/my/summary')) return { counts: { planned: 0, inProgress: 1, paused: 0, abandoned: 0, completed: 0 }, freeLimits: { planned: 5, inProgress: 5, paused: 5, abandoned: 5, completed: null }, hasPremium: false };
      if (path.endsWith('/my')) return { data: [project], total: 1, page: 1, limit: 24 };
      return project;
    }
    if (failure) throw failure;
    const input = JSON.parse(options.body as string);
    if (path.includes('/status-events/')) {
      history = history.map(event => path.endsWith(event.id) ? { ...event, effectiveDate: input.effectiveDate } : event);
      if (path.endsWith('e0')) project = { ...project, startedAt: input.effectiveDate };
      return history;
    }
    if (path.endsWith('/status') || path.endsWith('/complete')) {
      const newStatus = path.endsWith('/complete') ? 'completed' : input.status;
      history = [...history, { id: `e${history.length}`, projectId: project.id, sequence: history.length, previousStatus: project.status, newStatus, effectiveDate: input.effectiveDate }];
      project = { ...project, status: newStatus, ...(project.status === 'planned' ? { startedAt: input.effectiveDate } : {}), ...(newStatus === 'completed' ? { completedAt: input.effectiveDate } : {}) };
      return project;
    }
    project = { ...project, ...input }; return project;
  });
});
afterEach(() => { stores.forEach(store => store.dispatch(api.util.resetApiState())); stores.length = 0; });
function mount() {
  const store = makeStore(); stores.push(store);
  render(<Provider store={store}><MemoryRouter initialEntries={['/embroidery/projects/p1']}><Routes><Route path="/embroidery/projects/:id" element={<EmbroideryProjectPage />} /></Routes></MemoryRouter></Provider>);
  return store;
}
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value } });
const mutations = () => mocks.request.mock.calls.filter(([, options]) => options.method !== 'GET');
async function loaded() { mount(); await screen.findByRole('heading', { name: base.title }); await screen.findByText('Готовность: 25%'); await screen.findAllByRole('button', { name: 'Изменить дату' }); }
async function edit() { await loaded(); fireEvent.click(screen.getByRole('button', { name: 'Редактировать' })); return screen.getByRole('form', { name: 'Редактирование вышивки' }); }
async function dialog(name: string) { fireEvent.click(screen.getByRole('button', { name })); return screen.findByRole('dialog'); }
const body = () => JSON.parse(mutations().at(-1)![1].body);

describe('owner project page', () => {
  it('loads characteristics, owner notes, cover placeholder and server progress', async () => {
    await loaded(); expect(screen.getByText('Риолис')).toBeInTheDocument(); expect(screen.getByText('Артикул: ЛС-123')).toBeInTheDocument();
    for (const text of ['Крест', 'Аида', '18.2500', 'Электронная', 'Тихий лес', 'Личные подробности', 'По стежкам']) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByText(/Вышито: 1\s200 норм/)).toBeInTheDocument(); expect(screen.getByText(/Плановый объём: 4\s800 норм/)).toBeInTheDocument();
    expect(mocks.request.mock.calls.map(([url]) => url)).toEqual(expect.arrayContaining(['/embroidery/projects/p1', '/embroidery/projects/p1/status-events', `/embroidery/projects/p1/progress?${new URLSearchParams({ timeZone: userTimeZone() })}`]));
    expect(mocks.request.mock.calls.some(([url]) => /\/statistics\?/.test(url))).toBe(true);
  });
  it('omits absent fields while retaining explicit zero plans', async () => {
    project = { ...base, designer: null, article: null, technique: null, fabricType: null, fabricCount: null, chartWidth: null, chartHeight: null, description: null, notes: null, patternType: null };
    await loaded(); for (const text of ['Техника вышивания', 'Тип основы', 'Каунт', 'Описание', 'Личные заметки']) expect(screen.queryByText(text, { exact: true })).not.toBeInTheDocument();
    expect(screen.getByText('Полукрестики, план').nextSibling).toHaveTextContent('0');
  });
  it('shows unknown quantitative progress without fabricating zero percent', async () => {
    progress.progress = { ...progress.progress, percentage: null, normalizedPlanned: null }; mount(); await screen.findByText(/Готовность неизвестна/);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument(); expect(screen.queryByText(/Плановый объём:/)).not.toBeInTheDocument();
  });
  it.each([['10', '10%'], ['0.0000', '0%'], ['12.3456', '12.3456%']])('preserves server percentage %s', async (percentage, text) => {
    progress.progress.percentage = percentage; mount(); await screen.findByText(`Готовность: ${text}`);
  });
  it('does not show stitch amounts for percentage tracking', async () => {
    project.trackingMode = 'percentage'; await loaded(); expect(screen.queryByText(/Вышито:|Плановый объём:/)).not.toBeInTheDocument();
  });
  it.each([401, 403, 404])('does not render private data or request child resources after owner GET fails with %s', async status => {
    mocks.request.mockRejectedValue(new ApiError(status)); mount(); const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(status === 401 ? 'Войдите' : status === 403 ? 'владелец' : 'не найдена');
    expect(screen.queryByText(base.title)).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Редактировать' })).not.toBeInTheDocument(); expect(mocks.request).toHaveBeenCalledTimes(1);
  });
});

describe('project editing', () => {
  it('prefills current values and sends only edited characteristics and confirmed visibility', async () => {
    const form = await edit(); expect(screen.getByLabelText('Название *')).toHaveValue(base.title); expect(screen.getByLabelText('Каунт')).toHaveValue('18.2500');
    expect(screen.queryByLabelText('Статус', { exact: true })).not.toBeInTheDocument(); expect(screen.queryByLabelText('Способ учёта прогресса')).not.toBeInTheDocument();
    fill('Название *', 'Новая сказка'); fill('Публичность', 'public'); expect(mutations()).toHaveLength(0); fireEvent.submit(form);
    await screen.findByRole('heading', { name: 'Новая сказка' }); expect(body()).toEqual({ title: 'Новая сказка', visibility: 'public' });
    await screen.findByText('Публичный проект — виден в общем каталоге');
  });
  it('preserves NULL and zero values, and clears only explicitly edited fields', async () => {
    const form = await edit(); const plan = screen.getByText('Плановый объём', { exact: true }).parentElement!;
    expect(within(plan).getByLabelText('Крестики')).toHaveValue(''); expect(within(plan).getByLabelText('Полукрестики')).toHaveValue('0');
    fireEvent.change(within(plan).getByLabelText('Крестики'), { target: { value: '0' } }); fireEvent.change(within(plan).getByLabelText('Полукрестики'), { target: { value: '' } }); fill('Описание', ''); fireEvent.submit(form);
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Редактирование вышивки' })).not.toBeInTheDocument());
    expect(body()).toEqual({ description: null, totalCrosses: 0, totalHalfCrosses: null });
  });
  it('edits initial stitches and time without creating a diary record', async () => {
    const form = await edit(); const initial = screen.getByText('Начальный прогресс', { exact: true }).parentElement!;
    fireEvent.change(within(initial).getByLabelText('Крестики'), { target: { value: '200' } }); fill('Затрачено часов', '3'); fireEvent.submit(form);
    await waitFor(() => expect(mutations()).toHaveLength(1)); expect(body()).toEqual({ initialCrosses: 200, initialMinutes: 185 });
  });
  it('retains all values after a failed save and requires the name', async () => {
    const form = await edit(); fill('Название *', ' '); fireEvent.submit(form); expect(screen.getByRole('alert')).toHaveTextContent('название'); expect(mutations()).toHaveLength(0);
    fill('Название *', 'Новая'); fill('Личные заметки', 'Не потерять'); failure = new ApiError(0); fireEvent.submit(form); await screen.findByRole('alert');
    expect(screen.getByLabelText('Название *')).toHaveValue('Новая'); expect(screen.getByLabelText('Личные заметки')).toHaveValue('Не потерять');
  });
  it('does not save when editing is cancelled', async () => { await edit(); fill('Описание', 'Новый текст'); fireEvent.click(screen.getByRole('button', { name: 'Отмена' })); expect(mutations()).toHaveLength(0); expect(screen.getByText(base.description!)).toBeInTheDocument(); });
  it('prevents duplicate submissions while characteristics are saving', async () => {
    const form = await edit(); const original = mocks.request.getMockImplementation()!;
    let finish!: () => void;
    mocks.request.mockImplementation((url, options) => options.method === 'PATCH' ? new Promise(resolve => { finish = () => resolve(original(url, options)); }) : original(url, options));
    fill('Название *', 'Новая сказка'); fireEvent.submit(form); fireEvent.submit(form);
    await waitFor(() => expect(mutations()).toHaveLength(1)); expect(screen.getByRole('button', { name: 'Сохраняем…' })).toBeDisabled();
    finish(); await screen.findByRole('heading', { name: 'Новая сказка' });
  });
  it('does not offer initial progress editing on completed work', async () => {
    project.status = 'completed'; history = [initialEvent('completed')]; mount(); await screen.findByText('Готовность: 100%'); fireEvent.click(screen.getByRole('button', { name: 'Редактировать' }));
    expect(screen.queryByText('Начальный прогресс', { exact: true })).not.toBeInTheDocument(); fill('Описание', 'Новый текст'); fireEvent.submit(screen.getByRole('form', { name: 'Редактирование вышивки' }));
    await waitFor(() => expect(mutations()).toHaveLength(1)); expect(body()).toEqual({ description: 'Новый текст' });
  });
});

describe('project lifecycle', () => {
  it.each([
    ['planned', ['Начать вышивку']], ['inProgress', ['Приостановить', 'Прекратить', 'Завершить вышивку']],
    ['paused', ['Возобновить', 'Прекратить', 'Завершить вышивку']], ['abandoned', ['Возобновить', 'Приостановить', 'Завершить вышивку']], ['completed', []],
  ] as [Status, string[]][])('offers only allowed actions in %s', async (status, allowed) => {
    project.status = status; history = [initialEvent(status)]; mount(); await screen.findByRole('heading', { name: base.title });
    for (const label of ['Начать вышивку', 'Возобновить', 'Приостановить', 'Прекратить', 'Завершить вышивку']) expect(!!screen.queryByRole('button', { name: label })).toBe(allowed.includes(label));
  });
  it('starts planned work using the local calendar date and the dedicated status endpoint', async () => {
    project.status = 'planned'; project.startedAt = null; history = [initialEvent('planned')]; await loaded(); const modal = await dialog('Начать вышивку');
    expect(within(modal).getByText(/фактического начала/)).toBeInTheDocument(); expect(within(modal).getByLabelText('Дата начала вышивки')).toHaveValue(calendarToday());
    fill('Дата начала вышивки', '2020-01-10'); fireEvent.click(within(modal).getByRole('button', { name: 'Подтвердить' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); expect(mutations()[0][0]).toBe('/embroidery/projects/p1/status');
    expect(body()).toEqual({ effectiveDate: '2020-01-10', timeZone: userTimeZone(), status: 'inProgress' }); await screen.findByText('Начало:', { exact: false });
  });
  it.each([['inProgress', 'Приостановить', 'paused', 'Временная остановка'], ['inProgress', 'Прекратить', 'abandoned', 'без планируемого продолжения'], ['paused', 'Возобновить', 'inProgress', 'Исходная дата начала'], ['abandoned', 'Возобновить', 'inProgress', 'Исходная дата начала'], ['paused', 'Прекратить', 'abandoned', 'без планируемого продолжения'], ['abandoned', 'Приостановить', 'paused', 'Временная остановка']] as [Status, string, Status, string][])('performs %s → %s without replacing start date', async (status, label, target, explanation) => {
    project.status = status; history = [initialEvent(status)]; await loaded(); const modal = await dialog(label); expect(within(modal).getByText(new RegExp(explanation))).toBeInTheDocument();
    fill('Фактическая дата', '2020-02-01'); fireEvent.click(within(modal).getByRole('button', { name: 'Подтвердить' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); expect(body()).toEqual({ effectiveDate: '2020-02-01', timeZone: userTimeZone(), status: target }); expect(project.startedAt).toBe('2020-01-10');
  });
  it('completes irreversibly via /complete without changing counts or creating a final entry', async () => {
    await loaded(); const modal = await dialog('Завершить вышивку'); expect(within(modal).getByText(/Завершение необратимо/)).toBeInTheDocument();
    fill('Фактическая дата', '2020-03-01'); fireEvent.click(within(modal).getByRole('button', { name: 'Подтвердить' }));
    await screen.findByText('Готовность: 100%'); expect(mutations()[0][0]).toBe('/embroidery/projects/p1/complete'); expect(body()).toEqual({ effectiveDate: '2020-03-01', timeZone: userTimeZone() });
    expect(screen.queryByRole('button', { name: 'Возобновить' })).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Завершить вышивку' })).not.toBeInTheDocument(); expect(project.initialCrosses).toBe(12);
  });
  it.each(['paused', 'abandoned'] as const)('completes a %s project with unknown progress and no new report', async status => {
    project.status = status; history = [initialEvent(status)]; progress.progress.percentage = null; mount(); await screen.findByRole('button', { name: 'Завершить вышивку' });
    const modal = await dialog('Завершить вышивку'); fill('Фактическая дата', '2020-03-01'); fireEvent.click(within(modal).getByRole('button', { name: 'Подтвердить' }));
    await screen.findByText('Готовность: 100%'); expect(mutations()).toHaveLength(1); expect(mutations()[0][0]).toBe('/embroidery/projects/p1/complete');
  });
  it('retains the selected date and current status when quota rejects a transition', async () => {
    project.status = 'paused'; history = [initialEvent('paused')]; failure = new ApiError(409, 'EMBROIDERY_STATUS_LIMIT_REACHED'); await loaded(); const modal = await dialog('Возобновить'); fill('Фактическая дата', '2020-02-01');
    fireEvent.click(within(modal).getByRole('button', { name: 'Подтвердить' })); expect(await within(modal).findByRole('alert')).toHaveTextContent('лимит'); expect(screen.getByLabelText('Фактическая дата')).toHaveValue('2020-02-01'); expect(project.status).toBe('paused');
  });
  it('rejects future dates before a request and cancels without mutation', async () => {
    await loaded(); const modal = await dialog('Приостановить'); fill('Фактическая дата', '2999-01-01'); fireEvent.click(within(modal).getByRole('button', { name: 'Подтвердить' })); expect(screen.getByRole('alert')).toHaveTextContent('не позднее'); expect(mutations()).toHaveLength(0);
    fireEvent.click(within(modal).getByRole('button', { name: 'Отмена' })); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('prevents repeated submission and closing while a transition is saving', async () => {
    await loaded(); const original = mocks.request.getMockImplementation()!;
    let finish!: () => void;
    mocks.request.mockImplementation((url, options) => url.endsWith('/status') ? new Promise(resolve => { finish = () => resolve(original(url, options)); }) : original(url, options));
    const modal = await dialog('Приостановить'); const form = within(modal).getByRole('form'); fireEvent.submit(form); fireEvent.submit(form);
    await waitFor(() => expect(mutations()).toHaveLength(1)); expect(within(modal).getByRole('button', { name: 'Сохраняем…' })).toBeDisabled(); expect(within(modal).getByRole('button', { name: 'Отмена' })).toBeDisabled();
    fireEvent(modal, new Event('cancel', { cancelable: true })); expect(modal).toBeInTheDocument(); finish(); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('status history and historical completion', () => {
  it('orders same-day events by sequence, shows the initial state and never substitutes createdAt', async () => {
    history = [
      { ...initialEvent(), id: 'e2', sequence: 2, previousStatus: 'paused', newStatus: 'inProgress', effectiveDate: '2020-02-01' },
      { ...initialEvent(), id: 'e1', sequence: 1, previousStatus: 'inProgress', newStatus: 'paused', effectiveDate: '2020-02-01' },
      initialEvent(),
    ]; await loaded(); const rows = within(screen.getByRole('region', { name: 'История статусов' })).getAllByRole('listitem');
    expect(rows.map(row => row.querySelector('p')?.textContent)).toEqual(['Начальное состояние: В процессе', 'В процессе → Приостановлен', 'Приостановлен → В процессе']);
    expect(rows[1].querySelector('time')).toHaveTextContent('01.02.2020'); expect(rows[2].querySelector('time')).toHaveTextContent('01.02.2020');
  });
  it('corrects only the event date and refetches project, progress, history, list and summary', async () => {
    const store = mount(); await screen.findByRole('button', { name: 'Изменить дату' });
    const summarySubscription = store.dispatch(embroideryApi.endpoints.embroideryProjectSummary.initiate());
    const listSubscription = store.dispatch(embroideryApi.endpoints.embroideryProjects.initiate({ status: 'inProgress', page: 1, limit: 24 }));
    await Promise.all([summarySubscription, listSubscription]);
    const before = mocks.request.mock.calls.length;
    const modal = await dialog('Изменить дату'); fill('Фактическая дата', '2020-01-09'); fireEvent.click(within(modal).getByRole('button', { name: 'Сохранить дату' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mutations()[0][0]).toBe('/embroidery/projects/p1/status-events/e0'); expect(body()).toEqual({ effectiveDate: '2020-01-09', timeZone: userTimeZone() });
    await waitFor(() => expect(mocks.request.mock.calls.slice(before).filter(([, options]) => options.method === 'GET')).toHaveLength(8));
    expect(mocks.request.mock.calls.slice(before).map(([url]) => url)).toEqual(expect.arrayContaining(['/embroidery/projects/p1', '/embroidery/projects/p1/status-events', '/embroidery/projects/my/summary'])); summarySubscription.unsubscribe(); listSubscription.unsubscribe();
  });
  it('keeps chronology errors and the entered event date visible without changing the history', async () => {
    failure = new ApiError(400); await loaded(); const modal = await dialog('Изменить дату'); fill('Фактическая дата', '2020-02-01'); fireEvent.click(within(modal).getByRole('button', { name: 'Сохранить дату' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('хронологию'); expect(screen.getByLabelText('Фактическая дата')).toHaveValue('2020-02-01'); expect(history[0].effectiveDate).toBe('2020-01-10');
  });
  it.each([['2012-07-09', '09.07.2012'], ['2012-07', '07.2012'], ['2012', '2012'], [null, 'Дата не указана']])('opens historical completed work with date %s and no invented events', async (date, display) => {
    project = { ...base, status: 'completed', completedAt: date, startedAt: null }; history = [{ ...initialEvent('completed'), effectiveDate: date?.length === 10 ? date : null }];
    mount(); await screen.findByText('Готовность: 100%'); expect(screen.getByText(`Завершение: ${display}`)).toBeInTheDocument();
    const region = screen.getByRole('region', { name: 'История статусов' }); expect(await within(region).findAllByRole('listitem')).toHaveLength(1); expect(within(region).getByText('Начальное состояние: Завершён')).toBeInTheDocument();
  });
  it('corrects a historical completion through project PATCH while preserving year precision', async () => {
    project = { ...base, status: 'completed', completedAt: '2012', startedAt: null }; history = [initialEvent('completed')]; mount(); await screen.findByRole('button', { name: 'Изменить дату завершения' }); const modal = await dialog('Изменить дату завершения');
    expect(screen.getByLabelText('Точность даты')).toHaveValue('year'); expect(screen.getByLabelText('Дата завершения')).toHaveValue('2012'); fill('Дата завершения', '2013'); fireEvent.click(within(modal).getByRole('button', { name: 'Сохранить дату' }));
    await screen.findByText('Завершение: 2013'); expect(mutations()[0][0]).toBe('/embroidery/projects/p1'); expect(body()).toEqual({ completedAt: '2013', timeZone: userTimeZone() });
  });
  it.each([['month', '2013-08'], ['day', '2013-08-09'], ['year', '']] as const)('preserves historical completion precision %s and an explicitly unknown date', async (precision, value) => {
    project = { ...base, status: 'completed', completedAt: '2012', startedAt: null }; history = [initialEvent('completed')]; mount(); await screen.findByRole('button', { name: 'Изменить дату завершения' });
    const modal = await dialog('Изменить дату завершения'); fill('Точность даты', precision); fill('Дата завершения', value); fireEvent.click(within(modal).getByRole('button', { name: 'Сохранить дату' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); expect(body()).toEqual({ completedAt: value || null, timeZone: userTimeZone() });
  });
  it('requires exact dates when correcting a completion that followed transitions', async () => {
    project.status = 'completed'; project.completedAt = '2020-03-01'; history = [initialEvent(), { ...initialEvent('completed'), id: 'e1', sequence: 1, previousStatus: 'inProgress', effectiveDate: '2020-03-01' }];
    mount(); await screen.findByRole('button', { name: 'Изменить дату завершения' }); await dialog('Изменить дату завершения'); expect(screen.queryByLabelText('Точность даты')).not.toBeInTheDocument();
  });
});
