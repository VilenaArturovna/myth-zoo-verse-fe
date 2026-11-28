import { Toaster } from '@/components/Toast';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import auth from '@/auth/authSlice';
import WorldPage from '@/pages/WorldPage';
import { user, detail, report } from '@/pages/__tests__/fixtures';
const mocks = vi.hoisted(() => ({ reports: vi.fn(), create: vi.fn(), refetch: vi.fn(), detail: vi.fn(), photo: vi.fn(), upload: vi.fn() }));
vi.mock('./api', () => ({
  useMyReportsQuery: mocks.reports, useCreateReportMutation: () => [mocks.create], useReportQuery: mocks.detail, useLazyPhotoQuery: () => [mocks.photo], useUploadPhotoMutation: () => [mocks.upload],
}));
vi.mock('@/profile/useCurrentUser', () => ({ useCurrentUser: () => ({ user }) }));
vi.mock('./UnsavedChanges', () => ({ UnsavedChanges: () => null }));
vi.mock('./ReportEditor', () => ({ ReportEditor: ({ report, onSubmitted }: { report: import('./types').ReportDetail; onSubmitted: (report: import('./types').ReportDetail) => void }) => <button onClick={() => onSubmitted({ ...report, status: 'pending' })}>Submit mock</button> }));
vi.mock('./ReportReadOnly', () => ({ ReportReadOnly: ({ report }: { report: import('./types').ReportDetail }) => <p>Read only {report.status}</p> }));
import ReportPage, { NewReportPage } from '@/pages/ReportPage';
function Destination() { return <p>Открыт отчёт {useParams().id}</p>; }
function view(initialEntries = ['/']) {
  const store = configureStore({ reducer: { auth }, preloadedState: { auth: { user, status: 'authenticated' as const, error: null } } });
  return <StrictMode><Provider store={store}><MemoryRouter initialEntries={initialEntries}><Routes><Route path="/" element={<WorldPage />} /><Route path="/reports/new" element={<NewReportPage />} /><Route path="/reports/:id" element={<Destination />} /></Routes></MemoryRouter></Provider></StrictMode>;
}
function mount(initialEntries?: string[]) { return render(view(initialEntries)); }

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:preview') });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  mocks.photo.mockReturnValue({ unwrap: () => Promise.reject({ status: 404 }) });
  mocks.upload.mockReturnValue({ unwrap: () => Promise.resolve({}) });
  mocks.detail.mockImplementation((id: string) => ({ data: detail(report('draft', id)) }));
  mocks.reports.mockReturnValue({ data: [], isLoading: false, isFetching: false, refetch: mocks.refetch });
  mocks.refetch.mockReturnValue({ unwrap: () => Promise.resolve([]) });
  mocks.create.mockReturnValue({ unwrap: () => Promise.resolve(detail(report('draft', 'new-id'))) });
});

describe('draft creation and code word', () => {
  it('does not create automatically, including StrictMode renders', () => { mount(); expect(mocks.create).not.toHaveBeenCalled(); expect(screen.getByRole('button', { name: 'Получить кодовое слово' })).toBeEnabled(); });
  it('opens an existing draft without creating a new one', async () => {
    mocks.reports.mockReturnValue({ data: [report('pending'), report('draft', 'existing-id')], isFetching: true }); mount();
    expect(await screen.findByText('Слово existing-id')).toBeInTheDocument(); expect(screen.getByRole('link', { name: 'Сдать отчёт' })).toHaveAttribute('href', '/reports/existing-id'); expect(mocks.create).not.toHaveBeenCalled();
    const card = screen.getByRole('region', { name: 'Текущее кодовое слово' }); expect(card).toHaveClass('workspace-card');
    const word = screen.getByText('Слово existing-id'); expect(word.nextElementSibling).toHaveAttribute('aria-label', 'Скопировать кодовое слово');
    const actions = card.querySelector('.home-draft-actions')!; expect(actions.children).toHaveLength(2);
    expect(actions.children[0]).toHaveTextContent('Стартовое фото'); expect(actions.children[1]).toHaveTextContent('Сдать отчёт');
    expect(card.querySelector('.code-word')!.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('creates one draft and displays its word before any additional navigation', async () => {
    mount(); await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); });
    expect(mocks.create).toHaveBeenCalledOnce(); expect(screen.getByText('Слово new-id')).toBeInTheDocument(); expect(screen.queryByText('Открыт отчёт new-id')).not.toBeInTheDocument(); expect(await screen.findByRole('link', { name: 'Сдать отчёт' })).toHaveAttribute('href', '/reports/new-id');
  });
  it('prevents double clicks while creation is pending', async () => {
    let finish!: (value: unknown) => void; const promise = new Promise(resolve => { finish = resolve; }); mocks.create.mockReturnValue({ unwrap: () => promise }); mount();
    fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); fireEvent.click(screen.getByRole('button', { name: 'Получаем кодовое слово…' })); expect(mocks.create).toHaveBeenCalledOnce();
    await act(async () => { finish(detail(report('draft', 'once'))); }); expect(screen.getByText('Слово once')).toBeInTheDocument();
  });
  it('uploads the start photo from the word screen and continues the same draft', async () => {
    mount(); await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); });
    const picker = screen.getByLabelText('Выбрать файл: Стартовое фото'); await waitFor(() => expect(picker).toBeEnabled());
    expect(screen.getByTitle('Загрузить стартовое фото')).toBeInTheDocument();
    mocks.photo.mockReturnValue({ unwrap: () => Promise.resolve({ url: 'https://storage.test/start', expiresIn: 60 }) });
    const file = new File(['image'], 'start.jpg', { type: 'image/jpeg' }); fireEvent.change(picker, { target: { files: [file] } });
    await screen.findByText('Фото добавлено');
    expect(screen.queryByLabelText('Выбрать файл: Стартовое фото')).not.toBeInTheDocument();
    expect(screen.queryByAltText('Стартовое фото')).not.toBeInTheDocument();
    expect(mocks.upload).toHaveBeenCalledExactlyOnceWith({ id: 'new-id', type: 'start', file });
    expect(mocks.photo).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('link', { name: 'Сдать отчёт' })); expect(await screen.findByText('Открыт отчёт new-id')).toBeInTheDocument(); expect(mocks.create).toHaveBeenCalledOnce();
  });
  it('retains the successful creation response during list cache refresh', async () => {
    const rendered = mount(); await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); });
    mocks.reports.mockReturnValue({ data: [report('draft', 'new-id')], isFetching: true });
    rendered.rerender(view());
    expect(screen.getByText('Слово new-id')).toBeInTheDocument(); expect(mocks.create).toHaveBeenCalledOnce();
  });
  it('uses the DTO key after reopening without requesting an image', async () => {
    mocks.reports.mockReturnValue({ data: [report('draft', 'existing-id')], refetch: mocks.refetch });
    mocks.detail.mockReturnValue({ data: { ...detail(report('draft', 'existing-id')), startPhotoKey: 'start' } });
    mount();
    expect(screen.getByText('Фото добавлено')).toBeInTheDocument();
    expect(screen.queryByLabelText('Выбрать файл: Стартовое фото')).not.toBeInTheDocument();
    expect(screen.queryByAltText('Стартовое фото')).not.toBeInTheDocument();
    expect(mocks.photo).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Сдать отчёт' })).toHaveAttribute('href', '/reports/existing-id');
  });
  it('waits for backend upload confirmation before showing success', async () => {
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    mocks.upload.mockReturnValue({ unwrap: () => pending });
    mocks.reports.mockReturnValue({ data: [report('draft')], refetch: mocks.refetch });
    mount();
    fireEvent.change(screen.getByLabelText('Выбрать файл: Стартовое фото'), { target: { files: [new File(['image'], 'start.jpg', { type: 'image/jpeg' })] } });
    expect(screen.queryByText('Фото добавлено')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Выбрать файл: Стартовое фото')).toBeDisabled();
    await act(async () => { finish(); });
    expect(screen.getByText('Фото добавлено')).toBeInTheDocument();
    expect(mocks.photo).not.toHaveBeenCalled();
  });
  it('does not mark a failed upload successful', async () => {
    mocks.upload.mockReturnValue({ unwrap: () => Promise.reject({ status: 503 }) });
    mocks.reports.mockReturnValue({ data: [report('draft')], refetch: mocks.refetch });
    mount();
    fireEvent.change(screen.getByLabelText('Выбрать файл: Стартовое фото'), { target: { files: [new File(['image'], 'start.jpg', { type: 'image/jpeg' })] } });
    await screen.findByRole('alert');
    expect(screen.queryByText('Фото добавлено')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Выбрать файл: Стартовое фото')).toBeEnabled();
  });
  it('recovers an existing draft after conflict or lost response', async () => {
    mocks.create.mockReturnValue({ unwrap: () => Promise.reject({ status: 409 }) }); mocks.refetch.mockReturnValue({ unwrap: () => Promise.resolve([report('draft', 'race-winner')]) }); mount();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); }); expect(screen.getByText('Слово race-winner')).toBeInTheDocument();
  });
  it('shows a creation error without repeatedly issuing POST', async () => {
    mocks.create.mockReturnValue({ unwrap: () => Promise.reject({ status: 503 }) }); mount();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); }); expect(screen.getByRole('alert')).toHaveTextContent('Не удалось получить'); expect(mocks.create).toHaveBeenCalledOnce();
  });
  it('returns direct /reports/new links without a draft to home without creating anything', async () => {
    mount(['/reports/new']); expect(await screen.findByRole('heading', { name: 'Здравствуйте, Вилена!' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Получить кодовое слово' })).toBeInTheDocument(); expect(mocks.create).not.toHaveBeenCalled();
  });
  it('redirects direct /reports/new links to an existing editor', async () => {
    mocks.reports.mockReturnValue({ data: [report('draft', 'existing-id')], isFetching: true }); mount(['/reports/new']);
    expect(await screen.findByText('Открыт отчёт existing-id')).toBeInTheDocument(); expect(mocks.create).not.toHaveBeenCalled();
  });
  it('offers a new word after the current draft is submitted and its cached status changes', async () => {
    const rendered = mount(); await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); });
    mocks.reports.mockReturnValue({ data: [report('pending', 'new-id')], refetch: mocks.refetch }); rendered.rerender(view());
    expect(screen.getByRole('button', { name: 'Получить кодовое слово' })).toBeEnabled(); expect(screen.queryByText('Слово new-id')).not.toBeInTheDocument(); expect(mocks.create).toHaveBeenCalledOnce();
  });
  it('allows creation when other reports are already pending or in review', async () => {
    mocks.reports.mockReturnValue({ data: [report('pending'), report('inReview')], refetch: mocks.refetch }); mount();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); }); expect(mocks.create).toHaveBeenCalledOnce(); expect(screen.getByText('Слово new-id')).toBeInTheDocument();
  });
  it('keeps a newly created word visible through a stale list response', async () => {
    const rendered = mount(); await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Получить кодовое слово' })); });
    mocks.reports.mockReturnValue({ data: [], refetch: mocks.refetch }); rendered.rerender(view()); expect(screen.getByText('Слово new-id')).toBeInTheDocument();
  });
  it('switches the submitted report to read-only and follows later server statuses', async () => {
    const view = () => <MemoryRouter initialEntries={['/reports/same-id']}><Toaster /><Routes><Route path="/reports/:id" element={<ReportPage />} /></Routes></MemoryRouter>;
    const { rerender } = render(view());
    fireEvent.click(screen.getByRole('button', { name: 'Submit mock' }));
    expect(screen.getByText('Отчёт отправлен на проверку').closest('.report-workspace')).toBeNull(); expect(screen.getByText('Read only pending')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit mock' })).not.toBeInTheDocument();
    mocks.detail.mockReturnValue({ data: detail(report('pending', 'same-id')) }); rerender(view());
    mocks.detail.mockReturnValue({ data: detail(report('approved', 'same-id')) }); rerender(view());
    expect(screen.getByText('Read only approved')).toBeInTheDocument();
  });

});
