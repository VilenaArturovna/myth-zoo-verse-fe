import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { PhotoState, PhotoType } from './editorModel';
import { detail, report } from '@/pages/__tests__/fixtures';
const mocks = vi.hoisted(() => ({ save: vi.fn(), submit: vi.fn(), submitted: vi.fn() }));
vi.mock('./api', () => ({ useUpdateReportMutation: () => [mocks.save], useSubmitReportMutation: () => [mocks.submit] }));
vi.mock('./UnsavedChanges', () => ({ UnsavedChanges: ({ when }: { when: boolean }) => <span data-testid="unsaved">{String(when)}</span> }));
vi.mock('./PhotoField', async () => {
  const { useEffect } = await import('react');
  return { PhotoField: ({ type, onState }: { type: PhotoType; onState: (type: PhotoType, state: PhotoState) => void }) => {
    useEffect(() => { onState(type, { uploaded: true, busy: false, unsaved: false }); }, [type, onState]);
    return <span>{type}</span>;
  } };
});
import { ReportEditor } from './ReportEditor';
const draft = { ...detail(report('draft', 'same-id')), crosses: 100 };
const reply = (data: unknown) => ({ unwrap: () => Promise.resolve(data) });
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers();
  mocks.save.mockReturnValue(reply(draft)); mocks.submit.mockReturnValue(reply({ ...draft, status: 'pending' }));
});
afterEach(() => vi.useRealTimers());
function mount(status: 'draft' | 'rejected' = 'draft') { render(<ReportEditor report={{ ...draft, status, reviewerComment: status === 'rejected' ? 'Исправьте фото' : null }} onSubmitted={mocks.submitted} />); }

describe('report editor submission', () => {
  it('renders compact photo and stitch grids without secondary instructions', () => {
    mount(); expect(screen.getByRole('form')).toHaveClass('report-editor');
    expect(document.querySelector('.editor-photos')?.children).toHaveLength(3); expect(document.querySelector('.stitch-grid')?.children).toHaveLength(5);
    for (const label of ['Крестики', 'Полукрестики', 'Петит', 'Бисер', 'Бэкстич и шовчики']) expect(screen.getByLabelText(label)).toHaveAttribute('inputmode', 'numeric');
    for (const text of [/Напишите его на листе/, /Пустое поле считается нулём/, /Предварительный расчёт/]) expect(screen.queryByText(text)).not.toBeInTheDocument();
    expect(document.querySelector('.submission-section')).not.toHaveClass('editor-section');
    const cards = document.querySelectorAll('form.report-editor > .editor-section'); expect(cards).toHaveLength(4);
    const photos = screen.getByRole('region', { name: 'Фотографии' }); expect(photos).toHaveClass('editor-section'); expect(photos.querySelector('.editor-photos')?.children).toHaveLength(3);
    const stitches = screen.getByRole('region', { name: 'Стежки' }); expect(stitches).toHaveClass('editor-section'); expect(within(stitches).getAllByRole('textbox')).toHaveLength(5);
    const finalCard = screen.getByRole('region', { name: 'Комментарий и отправка' }); expect(finalCard).toHaveClass('editor-section');
    expect(within(finalCard).getByLabelText('Комментарий')).toBeInTheDocument(); expect(within(finalCard).getByRole('button', { name: 'Отправить на проверку' })).toBeInTheDocument();
  });
  it('uses the same read-only code word and raw stitch fields for autosave', async () => {
    mount(); expect(screen.getByText('Слово same-id')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скопировать кодовое слово' })).toBeInTheDocument();
    for (const card of document.querySelectorAll('form.report-editor > .editor-section')) expect(card).toHaveClass('workspace-card');
    fireEvent.change(screen.getByLabelText('Крестики'), { target: { value: '125' } });
    expect(screen.getByTestId('unsaved')).toHaveTextContent('true');
    await act(async () => { await vi.advanceTimersByTimeAsync(650); });
    expect(mocks.save).toHaveBeenCalledWith({ id: 'same-id', content: { crosses: 125, halfCrosses: 0, backstitch: 0, petits: 0, beads: 0, userComment: '' } });
    expect(screen.getByText('Сохранено')).toBeInTheDocument();
  });
  it('disables submission at 99 and allows it at 100 after confirmation', async () => {
    mount(); fireEvent.change(screen.getByLabelText('Крестики'), { target: { value: '99' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(650); }); expect(screen.getByRole('button', { name: 'Отправить на проверку' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Крестики'), { target: { value: '100' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(650); }); expect(screen.getByRole('button', { name: 'Отправить на проверку' })).toBeEnabled();
  });
  it('waits for unsaved changes before the submission request and prevents double submission', async () => {
    let confirm!: (value: unknown) => void; const pending = new Promise(resolve => { confirm = resolve; }); mocks.save.mockReturnValue({ unwrap: () => pending });
    mount(); fireEvent.change(screen.getByLabelText('Крестики'), { target: { value: '150' } });
    fireEvent.submit(screen.getByRole('form')); fireEvent.submit(screen.getByRole('form'));
    expect(mocks.save).toHaveBeenCalledOnce(); expect(mocks.submit).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Крестики')).toBeDisabled();
    await act(async () => { confirm(draft); });
    expect(mocks.submit).toHaveBeenCalledExactlyOnceWith('same-id'); expect(mocks.submitted).toHaveBeenCalledWith(expect.objectContaining({ id: 'same-id', status: 'pending' }));
  });
  it('blocks submission if saving fails', async () => {
    mocks.save.mockReturnValue({ unwrap: () => Promise.reject({ status: 503 }) }); mount();
    fireEvent.change(screen.getByLabelText('Комментарий'), { target: { value: 'Текст' } }); await act(async () => { fireEvent.submit(screen.getByRole('form')); });
    expect(mocks.submit).not.toHaveBeenCalled(); expect(screen.getByText('Ошибка сохранения')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Повторить сохранение' })).toBeInTheDocument();
  });
  it('corrects and resubmits rejected reports with their original ID and code word', async () => {
    mount('rejected'); expect(screen.getByText('Исправьте фото')).toBeInTheDocument(); expect(screen.getByText('Слово same-id')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Скопировать/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Комментарий'), { target: { value: 'Исправлено' } }); await act(async () => { await vi.advanceTimersByTimeAsync(650); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Повторно отправить на проверку' })); });
    expect(mocks.save.mock.calls[0][0].id).toBe('same-id'); expect(mocks.submit).toHaveBeenCalledExactlyOnceWith('same-id');
  });
  it('stops queued autosave once the submitted editor unmounts', async () => {
    const { unmount } = render(<ReportEditor report={draft} onSubmitted={mocks.submitted} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Отправить на проверку' })); }); unmount();
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); expect(mocks.save).not.toHaveBeenCalled();
  });
});
