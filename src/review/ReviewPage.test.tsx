import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import ReviewPage from '@/pages/ReviewPage';
import { assignment } from './testFixtures';
const mocks = vi.hoisted(() => ({ queue: vi.fn(), perform: vi.fn(), load: vi.fn() }));
vi.mock('./useReviewQueue', () => ({ useReviewQueue: mocks.queue }));
vi.mock('./ReviewPhoto', () => ({ ReviewPhoto: ({ type }: { type: string }) => <p>Фото {type}</p> }));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
const current = assignment();
function ready(extra = {}) { return { assignment: current, phase: 'assigned', busy: false, error: '', notice: '', uncertain: false, perform: mocks.perform, load: mocks.load, ...extra }; }
beforeEach(() => { vi.clearAllMocks(); mocks.queue.mockReturnValue(ready()); });
afterEach(() => vi.useRealTimers());
describe('review page', () => {
  it('renders review-only report content without identities or editing controls', () => {
    mocks.queue.mockReturnValue(ready({ assignment: { ...current, userId: 'SECRET-ID', username: 'SECRET-NAME', email: 'SECRET-EMAIL', reviewerId: 'SECRET-REVIEWER', authorUsername: 'SECRET-AUTHOR-NICK', reviewerUsername: 'SECRET-REVIEWER-NICK' } }));
    render(<ReviewPage />); expect(screen.getByText(current.codeWord)).toBeInTheDocument(); expect(screen.getByText('129')).toBeInTheDocument(); expect(screen.getByText('Описание работы')).toBeInTheDocument();
    for (const value of ['SECRET-ID', 'SECRET-NAME', 'SECRET-EMAIL', 'SECRET-REVIEWER', 'SECRET-AUTHOR-NICK', 'SECRET-REVIEWER-NICK']) expect(screen.queryByText(value)).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument(); expect(screen.getByText('Фото start')).toBeInTheDocument(); expect(screen.getByText('Фото finish')).toBeInTheDocument();
  });
  it('shows queue loading', () => { mocks.queue.mockReturnValue(ready({ assignment: null, phase: 'loading', busy: true })); render(<ReviewPage />); expect(screen.getByRole('status')).toHaveTextContent('Получаем отчёт'); });
  it('shows an empty queue with an explicit refresh', () => { mocks.queue.mockReturnValue(ready({ assignment: null, phase: 'empty' })); render(<ReviewPage />); expect(screen.getByText('Сейчас нет отчётов для проверки')).toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Проверить очередь' })); expect(mocks.load).toHaveBeenCalledOnce(); });
  it('approves immediately without a confirmation dialog', () => {
    render(<ReviewPage />); fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }));
    expect(mocks.perform).toHaveBeenCalledExactlyOnceWith('approve'); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('requires a non-whitespace rejection reason without an invented length limit', () => {
    render(<ReviewPage />); fireEvent.click(screen.getByRole('button', { name: 'Отклонить' })); const dialog = within(screen.getByRole('dialog')); const comment = dialog.getByRole('textbox');
    expect(comment).toBeRequired(); expect(comment).toHaveAccessibleName('Причина отклонения'); expect(comment).not.toHaveAttribute('maxlength');
    expect(comment).not.toHaveAttribute('aria-describedby'); expect(dialog.queryByText(/Объясните, что нужно исправить/)).not.toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Отклонить' })).toBeDisabled();
    fireEvent.change(comment, { target: { value: ' \n ' } }); expect(dialog.getByRole('button', { name: 'Отклонить' })).toBeDisabled(); expect(dialog.getByRole('alert')).toHaveTextContent('только из пробелов');
    fireEvent.change(comment, { target: { value: 'Не видно кодовое слово' } }); fireEvent.click(dialog.getByRole('button', { name: 'Отклонить' })); expect(mocks.perform).toHaveBeenCalledWith('reject', 'Не видно кодовое слово');
  });
  it.each(['Отчёт пропущен.', 'Отчёт подтверждён.', 'Отчёт отклонён.'])('keeps previous feedback outside the rejection dialog: %s', notice => {
    mocks.queue.mockReturnValue(ready({ notice })); render(<ReviewPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Отклонить' })); const dialog = within(screen.getByRole('dialog'));
    expect(screen.getByText(notice)).toBeInTheDocument(); expect(dialog.queryByText(notice)).not.toBeInTheDocument(); expect(dialog.queryByRole('status')).not.toBeInTheDocument();
  });
  it('keeps approval errors visible and allows retrying the same assignment', () => {
    const { rerender } = render(<ReviewPage />); fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }));
    mocks.queue.mockReturnValue(ready({ error: 'Не удалось подтвердить отчёт' })); rerender(<ReviewPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось подтвердить отчёт'); expect(screen.getByText(current.codeWord)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' })); expect(mocks.perform).toHaveBeenCalledTimes(2);
  });
  it('retains the rejection comment through validation and network errors for the same assignment', () => {
    const { rerender } = render(<ReviewPage />); fireEvent.click(screen.getByRole('button', { name: 'Отклонить' })); fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Мой комментарий' } });
    mocks.queue.mockReturnValue(ready({ error: 'Сервер недоступен' })); rerender(<ReviewPage />); expect(screen.getByRole('textbox')).toHaveValue('Мой комментарий'); expect(within(screen.getByRole('dialog')).getByText('Сервер недоступен')).toBeInTheDocument();
  });
  it('clears the previous dialog and comment on a new assignment, even for the same report', () => {
    const { rerender } = render(<ReviewPage />); fireEvent.click(screen.getByRole('button', { name: 'Отклонить' })); fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Старое решение' } });
    mocks.queue.mockReturnValue(ready({ assignment: { ...current, reviewAssignmentId: 'new-assignment' } })); rerender(<ReviewPage />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); fireEvent.click(screen.getByRole('button', { name: 'Отклонить' })); expect(screen.getByRole('textbox')).toHaveValue('');
  });
  it('skips through the shared serialized action', () => { render(<ReviewPage />); fireEvent.click(screen.getByRole('button', { name: 'Пропустить' })); expect(mocks.perform).toHaveBeenCalledWith('skip'); });
  it('disables all decisions while an action is pending', () => { mocks.queue.mockReturnValue(ready({ phase: 'acting', busy: true })); render(<ReviewPage />); for (const name of ['Подтвердить', 'Отклонить', 'Пропустить']) expect(screen.getByRole('button', { name })).toBeDisabled(); });
  it('blocks expired actions and offers the next assignment without automatically requesting it', async () => {
    mocks.queue.mockReturnValue(ready({ assignment: assignment('old', '2020-01-01T00:00:00Z') })); await act(async () => { render(<ReviewPage />); });
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    for (const name of ['Подтвердить', 'Отклонить', 'Пропустить']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    expect(screen.queryByText('Слово old')).not.toBeInTheDocument();
    expect(screen.queryByText('Фото start')).not.toBeInTheDocument();
    expect(screen.queryByText('Описание работы')).not.toBeInTheDocument();
    expect(screen.queryByText('129')).not.toBeInTheDocument();
    expect(mocks.load).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('button', { name: 'Получить следующий отчёт' })); expect(mocks.load).toHaveBeenCalledOnce();
  });
  it('blocks uncertain results until state is refreshed and shows the recovery error', () => {
    mocks.queue.mockReturnValue(ready({ phase: 'error', uncertain: true, error: 'Не удалось уточнить назначение' })); render(<ReviewPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('уточнить'); expect(screen.getByRole('button', { name: 'Подтвердить' })).toBeDisabled(); fireEvent.click(screen.getByRole('button', { name: 'Обновить назначение' })); expect(mocks.load).toHaveBeenCalledOnce();
  });
  it('places code word and timer in one compact header without copying or secondary instructions', () => {
    render(<ReviewPage />);
    const header = within(screen.getByRole('region', { name: 'Кодовое слово и время проверки' }));
    expect(header.getByText(current.codeWord)).toBeInTheDocument(); expect(header.getByRole('timer')).toBeInTheDocument();
    expect(header.queryByText('Осталось')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Скопировать/ })).not.toBeInTheDocument();
    for (const text of ['Назначение и время проверки определяет сервер.', 'Напишите его на листе и разместите рядом с вышивкой на фото.', 'Нормализованных стежков по данным сервера', 'Результат проверки']) expect(screen.queryByText(text)).not.toBeInTheDocument();
  });
  it('orders the shared cards as summary, stitches, dates, comment, start, finish, screenshot and actions', () => {
    mocks.queue.mockReturnValue(ready({ assignment: { ...current, createdAt: '2026-11-15T12:00:00Z', submittedAt: '2026-11-15T13:30:00Z' } }));
    render(<ReviewPage />);
    const nodes = [screen.getByRole('region', { name: 'Кодовое слово и время проверки' }), screen.getByRole('region', { name: 'Стежки' }), screen.getByLabelText('Даты отчёта'), screen.getByRole('heading', { name: 'Комментарий автора' }), screen.getByText('Фото start'), screen.getByText('Фото finish'), screen.getByText('Фото screenshot'), screen.getByRole('region', { name: 'Решение по отчёту' })];
    for (let i = 1; i < nodes.length; i++) expect(nodes[i - 1].compareDocumentPosition(nodes[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const name of ['Кодовое слово и время проверки', 'Стежки', 'Решение по отчёту']) expect(screen.getByRole('region', { name })).toHaveClass('workspace-card');
  });
  it('omits zero stitch types and does not invent a missing submittedAt or interval', () => {
    mocks.queue.mockReturnValue(ready({ assignment: { ...current, createdAt: '2026-11-15T12:00:00Z', submittedAt: null, halfCrosses: 0, beads: 0 } })); render(<ReviewPage />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3); expect(screen.queryByText(/Полукрестики:|Бисер:/)).not.toBeInTheDocument(); expect(screen.getByText('129')).toBeInTheDocument();
    expect(screen.getByText('Получено КС')).toBeInTheDocument(); expect(screen.queryByText('Отправлен')).not.toBeInTheDocument(); expect(screen.queryByText('До отправки')).not.toBeInTheDocument();
  });
  it('keeps a long code word and its timer in distinct horizontal header children', () => {
    const codeWord = 'ОченьДлинноеКодовоеСлово'.repeat(5); mocks.queue.mockReturnValue(ready({ assignment: { ...current, codeWord } })); render(<ReviewPage />);
    const header = screen.getByRole('region', { name: 'Кодовое слово и время проверки' }); const word = within(header).getByText(codeWord); const timer = within(header).getByRole('timer');
    expect(word.parentElement).toHaveClass('review-code-word'); expect(word.parentElement?.parentElement).toBe(header); expect(timer.parentElement?.parentElement).toBe(header);
    expect(header.children).toHaveLength(2); expect(within(header).queryByText('Осталось')).not.toBeInTheDocument();
  });
  it('shows the normalized total and five compact stitch chips without a table or row list', () => {
    render(<ReviewPage />); const region = screen.getByRole('region', { name: 'Стежки' });
    expect(within(region).getByText('129')).toBeInTheDocument();
    const chips = within(region).getByRole('list', { name: 'Стежки по видам' }); expect(within(chips).getAllByRole('listitem')).toHaveLength(5);
    for (const text of ['Крестики: 100', 'Полукрестики: 10', 'Петит: 15', 'Бисер: 6', 'Бэкстич: 20']) expect(within(chips).getByText(text)).toBeInTheDocument();
    expect(within(region).queryByRole('table')).not.toBeInTheDocument(); expect(region.querySelector('dl')).toBeNull();
  });
  it.each([null, '', '  \n '])('does not allocate a comment block for %s', userComment => {
    mocks.queue.mockReturnValue(ready({ assignment: { ...current, userComment } })); render(<ReviewPage />);
    expect(screen.queryByRole('heading', { name: 'Комментарий автора' })).not.toBeInTheDocument();
  });
  it('shows only the expired message and next button even if the previous view had feedback', () => {
    mocks.queue.mockReturnValue(ready({ assignment: assignment('expired', '2020-01-01T00:00:00Z'), error: 'Ошибка прошлого действия', notice: 'Прошлое уведомление' }));
    render(<ReviewPage />); expect(screen.getByRole('status')).toHaveTextContent('Время проверки истекло.');
    expect(screen.getAllByRole('button')).toHaveLength(1); expect(screen.getByRole('button')).toHaveAccessibleName('Получить следующий отчёт');
    expect(screen.queryByText('Ошибка прошлого действия')).not.toBeInTheDocument(); expect(screen.queryByText('Прошлое уведомление')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Кодовое слово и время проверки' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Фотографии отчёта' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Стежки' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Решение по отчёту' })).not.toBeInTheDocument();
  });
  it('removes active report content and an open decision dialog when the original timer expires', () => {
    vi.useFakeTimers(); const expires = new Date(Date.now() + 2000).toISOString();
    mocks.queue.mockReturnValue(ready({ assignment: assignment('short', expires) })); render(<ReviewPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Отклонить' })); expect(screen.getByRole('dialog')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Слово short')).not.toBeInTheDocument(); expect(screen.queryByText('Фото start')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1); expect(mocks.perform).not.toHaveBeenCalled(); expect(mocks.load).not.toHaveBeenCalled();
  });

});
