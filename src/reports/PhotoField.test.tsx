/// <reference types="node" />
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Toaster } from '@/components/Toast';
import { PhotoField } from './PhotoField';
import { ReportReadOnly } from './ReportReadOnly';
import type { ReportDetail } from './types';
import { detail, report } from '@/pages/__tests__/fixtures';
import { readFileSync } from 'node:fs';
const photoStyles = readFileSync('src/reports/PhotoField.css', 'utf8');
const mocks = vi.hoisted(() => ({ get: vi.fn(), upload: vi.fn(), abort: vi.fn() }));
vi.mock('./api', () => ({ useLazyPhotoQuery: () => [mocks.get], useUploadPhotoMutation: () => [mocks.upload] }));
const draft: ReportDetail = { ...detail(report('draft')), startPhotoKey: 'start-key' };
const link = (url = 'https://storage.test/photo') => ({ reportId: draft.id, type: 'start', url, expiresIn: 60 });
const reply = (data: unknown) => ({ unwrap: () => Promise.resolve(data), abort: mocks.abort });
const failure = (status: number) => ({ unwrap: () => Promise.reject({ status }), abort: mocks.abort });
function select(file = new File(['image'], 'start.jpg', { type: 'image/jpeg' })) { fireEvent.change(screen.getByLabelText('Выбрать файл: Стартовое фото'), { target: { files: [file] } }); return file; }

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:preview') });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  mocks.get.mockReturnValue(reply(link())); mocks.upload.mockReturnValue(reply({ reportId: draft.id, type: 'start' }));
});
afterEach(() => vi.useRealTimers());

describe('private report photos', () => {
  it('shows a compact upload control without repeated format hints', async () => {
    render(<PhotoField report={{ ...draft, startPhotoKey: null }} type="start" editable compact />);
    await waitFor(() => expect(screen.getByLabelText('Выбрать файл: Стартовое фото')).toBeEnabled());
    expect(screen.getByText('Загрузить')).toBeInTheDocument(); expect(screen.getByRole('region')).toHaveClass('compact-photo');
    expect(screen.getByText('Фото не загружено')).toBeInTheDocument(); expect(mocks.get).not.toHaveBeenCalled(); expect(screen.queryByText(/JPEG, PNG или WebP ·/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Камера: Стартовое фото')).toHaveAttribute('capture', 'environment');
  });
  it('restores an existing photo with the backend GET link', async () => {
    render(<PhotoField report={draft} type="start" editable />);
    expect(await screen.findByRole('img')).toHaveAttribute('src', link().url); expect(mocks.get).toHaveBeenCalledWith({ id: draft.id, type: 'start' }, true);
  });
  it('uploads a selected file then obtains a fresh backend link', async () => {
    render(<PhotoField report={draft} type="start" editable />); await screen.findByRole('img');
    mocks.get.mockReturnValue(reply(link('https://storage.test/new'))); const file = select();
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/new'));
    expect(mocks.upload).toHaveBeenCalledWith({ id: draft.id, type: 'start', file }); expect(screen.queryByText('Фотография загружена')).not.toBeInTheDocument(); expect(screen.queryByText('Фото загружено')).not.toBeInTheDocument(); expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
  });
  it('retains a failed selection for retry and reports unsaved state', async () => {
    const state = vi.fn(); render(<PhotoField report={draft} type="start" editable onState={state} />); await screen.findByRole('img');
    mocks.upload.mockReturnValue(failure(503)); select(); expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить');
    expect(screen.getByRole('button', { name: 'Повторить загрузку' })).toBeEnabled(); expect(state).toHaveBeenLastCalledWith('start', { uploaded: true, busy: false, unsaved: true });
    mocks.upload.mockReturnValue(reply({})); fireEvent.click(screen.getByRole('button', { name: 'Повторить загрузку' })); await waitFor(() => expect(state).toHaveBeenLastCalledWith('start', { uploaded: true, busy: false, unsaved: false }));
  });
  it('blocks another selection during an upload and replaces the photo on retry', async () => {
    let finish!: (value: unknown) => void; const pending = new Promise(resolve => { finish = resolve; });
    render(<PhotoField report={draft} type="start" editable />); await screen.findByRole('img');
    mocks.upload.mockReturnValue({ unwrap: () => pending }); select();
    expect(screen.getByLabelText('Выбрать файл: Стартовое фото')).toBeDisabled(); select(); expect(mocks.upload).toHaveBeenCalledOnce();
    mocks.get.mockReturnValue(reply(link('https://storage.test/replaced')));
    await act(async () => { finish({}); }); expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/replaced');
  });
  it('ignores an old link response that arrives after a newer upload', async () => {
    let oldReply!: (value: unknown) => void;
    const pending = new Promise(resolve => { oldReply = resolve; });
    mocks.get.mockReturnValueOnce({ unwrap: () => pending, abort: mocks.abort }).mockReturnValue(reply(link('https://storage.test/newest')));
    render(<PhotoField report={draft} type="start" editable />);
    select(); await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/newest'));
    await act(async () => { oldReply(link('https://storage.test/old')); });
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/newest');
  });
  it('checks format and size before posting', async () => {
    render(<PhotoField report={draft} type="start" editable />); await screen.findByRole('img'); select(new File(['image'], 'file.gif', { type: 'image/gif' }));
    expect(screen.getByRole('alert')).toHaveTextContent('JPG'); expect(mocks.upload).not.toHaveBeenCalled();
  });
  it('shows a persistent local error for an existing key returning 404', async () => {
    mocks.get.mockReturnValue(failure(404)); render(<PhotoField report={draft} type="start" editable />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось открыть фотографию'); expect(screen.getByRole('button', { name: 'Обновить изображение' })).toBeEnabled(); expect(mocks.get).toHaveBeenCalledOnce();
  });
  it('renews an expired link and does not reuse it permanently', async () => {
    vi.useFakeTimers(); render(<PhotoField report={draft} type="start" editable />); await act(async () => {});
    mocks.get.mockReturnValue(reply(link('https://storage.test/renewed'))); await act(async () => { await vi.advanceTimersByTimeAsync(55000); });
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/renewed');
  });
  it('does not offer upload controls in read-only mode', async () => {
    render(<PhotoField report={{ ...draft, status: 'pending' }} type="start" editable={false} />); await screen.findByRole('img');
    expect(screen.queryByLabelText('Выбрать файл: Стартовое фото')).not.toBeInTheDocument();
  });
  it('keeps approved report content visible after photos are deleted', () => {
    render(<ReportReadOnly report={{ ...draft, status: 'approved', approvedAt: '2020-01-01T00:00:00Z' }} />);
    expect(screen.getByText('250')).toBeInTheDocument(); expect(screen.getByText('Слово draft')).toBeInTheDocument();
    expect(screen.getAllByText('Фотографии удалены по истечении срока хранения')).toHaveLength(3); expect(mocks.get).not.toHaveBeenCalled();
  });
  it('does not fetch or render deleted approved photos', () => {
    render(<PhotoField report={{ ...draft, status: 'approved', approvedAt: '2020-01-01T00:00:00Z' }} type="start" editable={false} />);
    expect(screen.getByText('Фотографии удалены по истечении срока хранения')).toBeInTheDocument(); expect(mocks.get).not.toHaveBeenCalled(); expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
  const types = ['start', 'finish', 'screenshot'] as const;
  function photos(value: ReportDetail) { return <>{types.map(type => <PhotoField key={type} report={value} type={type} editable compact />)}</>; }
  it('does not request any photo for missing, empty or whitespace-only keys', () => {
    render(photos({ ...draft, startPhotoKey: null, finishPhotoKey: '', screenshotPhotoKey: '  ' }));
    expect(mocks.get).not.toHaveBeenCalled(); expect(screen.getAllByText('Фото не загружено')).toHaveLength(3); expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('requests only start when only its key exists, including reopening the editor', async () => {
    const first = render(photos(draft)); await screen.findByAltText('Стартовое фото');
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith({ id: draft.id, type: 'start' }, true);
    first.unmount(); mocks.get.mockClear(); render(photos(draft)); await screen.findByAltText('Стартовое фото');
    expect(mocks.get).toHaveBeenCalledExactlyOnceWith({ id: draft.id, type: 'start' }, true);
  });
  it('requests all three existing photos and reserves the same preview/action structure', async () => {
    const { container } = render(photos({ ...draft, finishPhotoKey: 'finish', screenshotPhotoKey: 'screen' }));
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(3));
    expect(mocks.get.mock.calls.map(([arg]) => arg.type)).toEqual(types);
    for (const field of container.querySelectorAll('.photo-field')) {
      expect(field).toHaveClass('compact-photo');
      expect(field.querySelector('.photo-preview')?.nextElementSibling).toHaveClass('photo-actions');
    }
  });
  it('keeps equal preview slots and action order with and without images', async () => {
    const { container } = render(photos(draft)); await screen.findByRole('img');
    for (const field of container.querySelectorAll('.photo-field')) {
      expect(field.querySelector('.photo-preview')?.nextElementSibling).toHaveClass('photo-actions');
      expect(field.children[0].tagName).toBe('H3');
    }
    expect(container.querySelectorAll('.photo-preview')).toHaveLength(3);
  });
  it.each(types)('keeps %s controls outside the bounded preview for loaded and missing photos', async type => {
    const label = { start: 'Стартовое фото', finish: 'Финишное фото', screenshot: 'Скриншот Saga/Paradise' }[type];
    const view = (exists: boolean) => <><style>{photoStyles}</style><PhotoField report={{ ...draft, [`${type}PhotoKey`]: exists ? 'photo-key' : null }} type={type} editable compact /></>;
    const { rerender } = render(view(false));
    const field = screen.getByRole('region');
    const preview = field.querySelector<HTMLDivElement>('.photo-preview')!;
    const actions = field.querySelector<HTMLDivElement>('.photo-actions')!;
    expect(screen.getByText('Фото не загружено').parentElement).toBe(preview);
    expect(field.children[0].tagName).toBe('H3');
    expect(preview.previousElementSibling).toBe(field.children[0]);
    expect(preview.nextElementSibling).toBe(actions);
    expect(actions.parentElement).toBe(field); expect(preview).not.toContainElement(actions);
    expect(getComputedStyle(actions).position).toBe('static');
    expect(getComputedStyle(actions).margin).toBe('0px');
    expect(getComputedStyle(preview).display).toBe('flex');
    expect(getComputedStyle(preview).overflow).toBe('hidden');
    expect(getComputedStyle(preview).flexShrink).toBe('0');
    rerender(view(true));
    const image = await screen.findByRole('img');
    expect(image.parentElement).toBe(preview); expect(preview.nextElementSibling).toBe(actions);
    expect(actions).not.toContainElement(image);
    expect(getComputedStyle(image).objectFit).toBe('contain');
    expect(getComputedStyle(image).maxHeight).toBe('100%');
    expect(getComputedStyle(image).minHeight).toBe('0');
    expect(screen.getByLabelText(`Камера: ${label}`)).toHaveAttribute('capture', 'environment');
    expect(screen.getByLabelText(`Выбрать файл: ${label}`)).toBeEnabled();
  });
  it.each(types)('uploads a camera file for %s without moving controls into the local preview', async type => {
    const label = { start: 'Стартовое фото', finish: 'Финишное фото', screenshot: 'Скриншот Saga/Paradise' }[type];
    let finish!: (value: unknown) => void;
    mocks.upload.mockReturnValue({ unwrap: () => new Promise(resolve => { finish = resolve; }) });
    render(<PhotoField report={{ ...draft, startPhotoKey: null }} type={type} editable compact />);
    const camera = screen.getByLabelText(`Камера: ${label}`);
    const actions = camera.closest('.photo-actions')!;
    const file = new File(['camera'], 'camera.jpg', { type: 'image/jpeg' });
    fireEvent.change(camera, { target: { files: [file] } });
    const image = screen.getByRole('img'); expect(image).toHaveAttribute('src', 'blob:preview');
    expect(image.parentElement?.nextElementSibling).toBe(actions);
    expect(actions).not.toContainElement(image); expect(camera).toBeDisabled();
    expect(mocks.upload).toHaveBeenCalledExactlyOnceWith({ id: draft.id, type, file });
    await act(async () => { finish({}); });
    expect(screen.getByRole('img')).toHaveAttribute('src', link().url); expect(camera).toBeEnabled();
    expect(screen.getByRole('img').parentElement?.nextElementSibling).toBe(actions);
  });
  it('isolates an error and manual retry to the affected photo without automatic retries', async () => {
    mocks.get.mockImplementation(({ type }) => type === 'finish' ? failure(503) : reply(link(`https://storage.test/${type}`)));
    render(photos({ ...draft, finishPhotoKey: 'finish', screenshotPhotoKey: 'screen' }));
    await screen.findByRole('alert'); expect(screen.getAllByRole('img')).toHaveLength(2); expect(mocks.get).toHaveBeenCalledTimes(3);
    mocks.get.mockImplementation(({ type }) => reply(link(`https://storage.test/${type}`)));
    fireEvent.click(screen.getByRole('button', { name: 'Обновить изображение' })); await screen.findByAltText('Финишное фото');
    expect(mocks.get).toHaveBeenCalledTimes(4); expect(mocks.get).toHaveBeenLastCalledWith({ id: draft.id, type: 'finish' }, false);
    expect(screen.getByAltText('Стартовое фото')).toHaveAttribute('src', 'https://storage.test/start'); expect(screen.getByAltText('Скриншот Saga/Paradise')).toHaveAttribute('src', 'https://storage.test/screenshot');
  });
  it('fetches only the newly uploaded photo and ignores its refreshed DTO key', async () => {
    const empty = { ...draft, startPhotoKey: null };
    const { rerender } = render(photos(empty)); expect(mocks.get).not.toHaveBeenCalled();
    select(); await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', link().url));
    rerender(photos(draft)); expect(mocks.get).toHaveBeenCalledExactlyOnceWith({ id: draft.id, type: 'start' }, false);
    expect(screen.queryByText('Фотография загружена')).not.toBeInTheDocument();
  });
  it('shows upload success outside the field as a temporary toast', async () => {
    vi.useFakeTimers(); render(<><Toaster /><PhotoField report={{ ...draft, startPhotoKey: null }} type="start" editable /></>);
    await act(async () => { select(); }); expect(screen.getByText('Фото загружено').closest('.photo-field')).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); }); expect(screen.queryByText('Фото загружено')).not.toBeInTheDocument();
  });
  it('renews a cached URL that has already expired before displaying it', async () => {
    mocks.get.mockReturnValueOnce(reply({ ...link('https://storage.test/expired'), expiresAt: Date.now() - 1000 })).mockReturnValue(reply(link('https://storage.test/fresh')));
    render(<PhotoField report={draft} type="start" editable />);
    expect(await screen.findByRole('img')).toHaveAttribute('src', 'https://storage.test/fresh'); expect(mocks.get).toHaveBeenCalledTimes(2);
  });

});
