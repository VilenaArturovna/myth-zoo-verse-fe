import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { api } from '@/app/api';
import { ApiError } from '@/auth/errors';
import { ProjectCover } from './ProjectCover';
import { ProjectPhotos } from './ProjectPhotos';
import { ProjectCard } from './ProjectCard';
import MyEmbroideryPage from './MyEmbroideryPage';
import { EmbroideryImageViewer } from './EmbroideryImageViewer';
import { embroideryApi } from './api';
import { PHOTO_MAX_BYTES, signPhoto, type Photo } from './photoModel';
import type { ProjectListItem } from './model';

const mocks = vi.hoisted(() => ({ request: vi.fn(), raw: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { request: mocks.request, raw: mocks.raw } }));
const base: Photo = { id: 'cover', type: 'manufacturer', mimeType: 'image/webp', sizeBytes: 100, width: 400, height: 300, url: 'https://storage.test/cover-full', thumbnailUrl: 'https://storage.test/cover-thumb', expiresIn: 300, uploadedAt: '2026-01-01T00:00:00Z', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
const project: ProjectListItem = { id: 'p', title: 'Лес', status: 'completed', trackingMode: 'stitches', visibility: 'private', designer: null, completedAt: null, createdAt: '', updatedAt: '', isPinned: false, pinnedPosition: null, progressPercentage: 100, cover: { id: 'cover', type: 'manufacturer', mimeType: 'image/webp', width: 400, height: 300, uploadedAt: base.uploadedAt }, progressPercent: 100, completedNormalizedStitches: null, lastEntryDate: null, coverThumbnailUrl: 'https://storage.test/cover-thumb?v=0' };
const process = (id: string, day = '02'): Photo => ({ ...base, id, type: 'process', url: `https://storage.test/${id}-full`, thumbnailUrl: `https://storage.test/${id}-thumb`, uploadedAt: `2026-01-${day}T00:00:00Z` });
let cover: Photo | null;
let photos: Photo[];
let failure: ApiError | null;
let version: number;
const stores: ReturnType<typeof makeStore>[] = [];
function makeStore() { return configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: getDefault => getDefault().concat(api.middleware) }); }
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  class TestPointerEvent extends MouseEvent { pointerId: number; constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; } }
  vi.stubGlobal('PointerEvent', TestPointerEvent);
});
beforeEach(() => {
  vi.clearAllMocks(); cover = { ...base }; photos = []; failure = null; version = 0;
  const links = (photo: Photo) => ({ ...photo, url: `${photo.url}?v=${version}`, thumbnailUrl: `${photo.thumbnailUrl}?v=${version}` });
  mocks.request.mockImplementation(async (url: string, options: RequestInit) => {
    const path = url.split('?')[0];
    if (options.method === 'GET') {
      if (path.endsWith('/cover')) return cover ? links(cover) : null;
      if (path.endsWith('/photos')) return { data: photos.map(links) };
      if (path.endsWith('/my')) return { data: [{ ...project, coverThumbnailUrl: cover ? `${cover.thumbnailUrl}?v=${version}` : null, cover }], total: 1, page: 1, limit: 24 };
      if (path.endsWith('/my/summary')) return { counts: {}, freeLimits: {}, hasPremium: false };
      return project;
    }
    if (failure) throw failure;
    if (options.method === 'DELETE') { if (path.endsWith('/cover')) cover = null; else photos = photos.filter(photo => !path.endsWith(`/${photo.id}`)); return undefined; }
    if (options.method === 'PATCH') { cover = { ...cover!, type: JSON.parse(options.body as string).type }; return links(cover); }
    const body = options.body as FormData;
    const saved: Photo = { ...base, id: `new-${photos.length}`, uploadedAt: '2026-01-10T00:00:00Z', url: 'https://storage.test/new-full', thumbnailUrl: 'https://storage.test/new-thumb', type: path.endsWith('/cover') ? body.get('type') as Photo['type'] || 'personal' : 'process' };
    if (path.endsWith('/cover')) cover = saved; else photos = [...(photos.length >= 3 ? photos.slice(1) : photos), saved]; return links(saved);
  });
});
afterEach(() => { stores.forEach(store => store.dispatch(api.util.resetApiState())); stores.length = 0; });
function mount(content = <><ProjectCover projectId="p" title="Лес" /><ProjectPhotos projectId="p" /></>) {
  const store = makeStore(); stores.push(store); render(<Provider store={store}><MemoryRouter>{content}</MemoryRouter></Provider>); return store;
}
const writes = () => mocks.request.mock.calls.filter(([, options]) => options.method !== 'GET');
const reads = (suffix: string) => mocks.request.mock.calls.filter(([url, options]) => options.method === 'GET' && url.endsWith(suffix));
function choose(file = new File(['image'], 'forest.png', { type: 'image/png' })) { fireEvent.change(screen.getByLabelText('Изображение', { exact: true }), { target: { files: [file] } }); return file; }
async function openUpload(name = 'Заменить обложку') { fireEvent.click(await screen.findByRole('button', { name })); return screen.getByRole('dialog'); }
async function send() { fireEvent.click(screen.getByRole('button', { name: 'Загрузить изображение' })); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); }

describe('project image management', () => {
  it.each(['upload', 'replace', 'delete'])('refreshes the catalog thumbnail after cover %s', async action => {
    if (action === 'upload') cover = null;
    mount(<><MyEmbroideryPage /><ProjectCover projectId="p" title="Лес" /></>);
    const card = await screen.findByRole('article');
    if (action === 'upload') expect(within(card).queryByRole('img')).not.toBeInTheDocument();
    else expect(within(card).getByRole('img')).toHaveAttribute('src', 'https://storage.test/cover-thumb?v=0');
    if (action === 'delete') {
      fireEvent.click(await screen.findByRole('button', { name: 'Удалить обложку' }));
      fireEvent.click(screen.getByRole('button', { name: 'Подтвердить удаление' }));
      await waitFor(() => expect(within(card).queryByRole('img')).not.toBeInTheDocument());
    } else {
      await openUpload(action === 'upload' ? 'Загрузить обложку' : 'Заменить обложку'); choose(); await send();
      await waitFor(() => expect(within(card).getByRole('img')).toHaveAttribute('src', 'https://storage.test/new-thumb?v=0'));
    }
    expect(reads('/cover')).toHaveLength(2);
    expect(mocks.request.mock.calls.filter(([url, options]) => url.startsWith('/embroidery/projects/my?') && options.method === 'GET')).toHaveLength(2);
  });
  it('displays cover and process thumbnails with one shared GET per collection', async () => {
    photos = [process('one'), process('two', '03'), process('three', '04')]; mount();
    const image = await screen.findByRole('img', { name: 'Обложка вышивки «Лес»' }); expect(image).toHaveAttribute('src', 'https://storage.test/cover-thumb?v=0');
    expect(screen.getAllByRole('img')).toHaveLength(4); expect(reads('/cover')).toHaveLength(1); expect(reads('/photos')).toHaveLength(1); expect(mocks.raw).not.toHaveBeenCalled();
  });
  it('shows a placeholder and empty gallery when no images exist', async () => {
    cover = null; mount(); await screen.findByText('Фотографий процесса пока нет.'); expect(screen.getByText('Лес')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Загрузить обложку' })).toBeEnabled(); expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
  it('uploads an optional cover as multipart and lets the backend choose its default type', async () => {
    cover = null; mount(); await openUpload('Загрузить обложку'); const file = choose(); expect(screen.getByText('Выбран файл: forest.png')).toBeInTheDocument(); await send();
    expect(writes()[0][0]).toBe('/embroidery/projects/p/cover'); const body = writes()[0][1].body as FormData; expect(body.get('file')).toBe(file); expect(body.has('type')).toBe(false); await screen.findByText('Моя вышивка', { selector: 'p' });
    expect(reads('/cover')).toHaveLength(2);
  });
  it('replaces a cover without prematurely hiding the old image and preserves a manually chosen type', async () => {
    mount(); await openUpload(); const file = choose(); const original = mocks.request.getMockImplementation()!; let finish!: () => void;
    mocks.request.mockImplementation((url, options) => options.method === 'POST' ? new Promise(resolve => { finish = () => resolve(original(url, options)); }) : original(url, options));
    const form = screen.getByRole('form', { name: 'Заменить обложку' }); fireEvent.submit(form); fireEvent.submit(form); await waitFor(() => expect(writes()).toHaveLength(1));
    expect(screen.getByRole('img', { name: 'Обложка вышивки «Лес»' })).toHaveAttribute('src', 'https://storage.test/cover-thumb?v=0'); expect(screen.getByRole('button', { name: 'Загрузить изображение' })).toBeDisabled();
    finish(); await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument()); expect((writes()[0][1].body as FormData).get('file')).toBe(file); expect((writes()[0][1].body as FormData).get('type')).toBe('manufacturer');
    await waitFor(() => expect(screen.getByRole('img', { name: 'Обложка вышивки «Лес»' })).toHaveAttribute('src', 'https://storage.test/new-thumb?v=0'));
  });
  it('changes the type only after confirmation via PATCH', async () => {
    mount(); await screen.findByText('Обложка производителя', { selector: 'p' }); fireEvent.change(screen.getByLabelText('Тип обложки'), { target: { value: 'personal' } }); expect(writes()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить тип' })); await screen.findByText('Моя вышивка', { selector: 'p' }); expect(JSON.parse(writes()[0][1].body)).toEqual({ type: 'personal' }); expect(writes()[0][1].method).toBe('PATCH');
  });
  it('confirms cover removal before DELETE and restores the placeholder', async () => {
    mount(); fireEvent.click(await screen.findByRole('button', { name: 'Удалить обложку' })); expect(writes()).toHaveLength(0); fireEvent.click(screen.getByRole('button', { name: 'Подтвердить удаление' }));
    await screen.findByRole('button', { name: 'Загрузить обложку' }); expect(writes()[0]).toMatchObject(['/embroidery/projects/p/cover', { method: 'DELETE' }]); expect(screen.queryByRole('img', { name: 'Обложка вышивки «Лес»' })).not.toBeInTheDocument();
  });
  it('warns which oldest photo the fourth upload replaces and refreshes only after success', async () => {
    photos = [process('one'), process('two', '03'), process('three', '04')]; mount(); const modal = await openUpload('Добавить фотографию');
    expect(within(modal).getByText(/Новая фотография заменит самую старую/)).toBeInTheDocument(); expect(within(modal).getByRole('img', { name: 'Фотография, которая будет заменена' })).toHaveAttribute('src', 'https://storage.test/one-thumb?v=0');
    choose(); await send(); await waitFor(() => expect(photos.map(photo => photo.id)).not.toContain('one')); expect(writes()[0][0]).toBe('/embroidery/projects/p/photos'); expect((writes()[0][1].body as FormData).has('type')).toBe(false);
    await waitFor(() => expect(screen.getByRole('img', { name: 'Фотография процесса 3' })).toHaveAttribute('src', 'https://storage.test/new-thumb?v=0'));
  });
  it('does not guess a replacement when timestamps are ambiguous', async () => {
    photos = [process('one'), process('two'), process('three')]; mount(); const modal = await openUpload('Добавить фотографию'); expect(within(modal).getByText(/Новая фотография заменит/)).toBeInTheDocument(); expect(within(modal).queryByRole('img')).not.toBeInTheDocument();
  });
  it('uploads the first process photo and keeps diary operations independent', async () => {
    mount(); await openUpload('Добавить фотографию'); choose(); await send(); await screen.findByRole('img', { name: 'Фотография процесса 1' }); expect(writes().map(([url]) => url)).toEqual(['/embroidery/projects/p/photos']);
  });
  it('deletes exactly one selected process photo after confirmation', async () => {
    photos = [process('one'), process('two', '03')]; mount(); fireEvent.click(await screen.findByRole('button', { name: 'Удалить фотографию 2' })); fireEvent.click(screen.getByRole('button', { name: 'Подтвердить удаление' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Удалить фотографию 2' })).not.toBeInTheDocument()); expect(photos.map(photo => photo.id)).toEqual(['one']); expect(writes()[0][0]).toBe('/embroidery/projects/p/photos/two');
  });
  it.each(['heic', 'svg', 'oversized'])('rejects invalid files before any upload: %s', async kind => {
    const file = kind === 'heic' ? new File(['heic'], 'phone.heic', { type: 'image/heic' }) : kind === 'svg' ? new File(['svg'], 'image.svg', { type: 'image/svg+xml' }) : new File([new Uint8Array(PHOTO_MAX_BYTES + 1)], 'large.jpg', { type: 'image/jpeg' });
    mount(); await openUpload(); choose(file); expect(screen.getByRole('alert')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Загрузить изображение' })).toBeDisabled(); expect(writes()).toHaveLength(0);
  });
  it('cancels a selected file without a request', async () => { mount(); await openUpload(); choose(); fireEvent.click(screen.getByRole('button', { name: 'Отменить выбор' })); expect(screen.queryByText('Выбран файл: forest.png')).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Загрузить изображение' })).toBeDisabled(); expect(writes()).toHaveLength(0); });
  it('keeps the old cover, selected file and safe error when storage upload fails', async () => {
    mount(); await openUpload(); choose(); failure = new ApiError(503); fireEvent.click(screen.getByRole('button', { name: 'Загрузить изображение' })); await screen.findByRole('alert');
    expect(screen.getByText('Выбран файл: forest.png')).toBeInTheDocument(); expect(screen.getByRole('img', { name: 'Обложка вышивки «Лес»' })).toHaveAttribute('src', 'https://storage.test/cover-thumb?v=0'); expect(reads('/cover')).toHaveLength(1);
  });
  it('does not remove an existing photograph after DELETE fails', async () => {
    photos = [process('one')]; failure = new ApiError(503); mount(); fireEvent.click(await screen.findByRole('button', { name: 'Удалить фотографию 1' })); fireEvent.click(screen.getByRole('button', { name: 'Подтвердить удаление' })); await screen.findByRole('alert'); expect(screen.getByRole('img', { name: 'Фотография процесса 1' })).toBeInTheDocument();
  });
  it('offers full photo management for a completed project without any status mutation', async () => {
    mount(); await screen.findByRole('button', { name: 'Заменить обложку' }); expect(screen.getByRole('button', { name: 'Добавить фотографию' })).toBeEnabled(); expect(screen.getByRole('button', { name: 'Удалить обложку' })).toBeEnabled(); expect(writes()).toHaveLength(0);
  });
  it('shows no owner actions in read-only mode', async () => {
    photos = [process('one')]; mount(<><ProjectCover projectId="p" title="Лес" readOnly /><ProjectPhotos projectId="p" readOnly /></>); await screen.findByRole('img', { name: 'Фотография процесса 1' });
    for (const name of ['Загрузить обложку', 'Заменить обложку', 'Удалить обложку', 'Добавить фотографию', 'Удалить фотографию 1', 'Сохранить тип']) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument(); expect(screen.queryByLabelText('Тип обложки')).not.toBeInTheDocument();
  });
  it('does not expose photos or actions after an authorization error', async () => {
    mocks.request.mockRejectedValue(new ApiError(403)); mount(); await screen.findAllByRole('alert'); expect(screen.queryByRole('img')).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Добавить фотографию' })).not.toBeInTheDocument(); expect(screen.queryByRole('button', { name: 'Загрузить обложку' })).not.toBeInTheDocument();
  });
  it('never makes an image GET per catalog card, even when every card has a cover', () => {
    mount(<>{Array.from({ length: 24 }, (_, index) => <ProjectCard key={index} project={{ ...project, id: `p${index}` }} />)}</>); expect(screen.getAllByRole('article')).toHaveLength(24); expect(mocks.request).not.toHaveBeenCalled();
  });
  it('invalidates the catalog and project alongside both image reads after an upload', async () => {
    const store = mount(); await screen.findByRole('button', { name: 'Заменить обложку' });
    const subscriptions = [store.dispatch(embroideryApi.endpoints.embroideryProject.initiate('p')), store.dispatch(embroideryApi.endpoints.embroideryProjects.initiate({ status: 'completed', page: 1, limit: 24 }))]; await Promise.all(subscriptions); const before = mocks.request.mock.calls.length;
    await openUpload(); choose(); await send(); await waitFor(() => expect(mocks.request.mock.calls.slice(before).filter(([, options]) => options.method === 'GET')).toHaveLength(4)); subscriptions.forEach(subscription => subscription.unsubscribe());
  });
});

describe('signed URLs and read-only image viewer', () => {
  it('opens the full image, switches with buttons and keyboard, and closes on dialog cancel', async () => {
    photos = [process('one')]; mount(); fireEvent.click(await screen.findByRole('button', { name: 'Открыть: Обложка вышивки «Лес»' })); const modal = await screen.findByRole('dialog');
    expect(within(modal).getByRole('img', { name: 'Обложка — полный размер' })).toHaveAttribute('src', 'https://storage.test/cover-full?v=0'); fireEvent.click(within(modal).getByRole('button', { name: 'Следующее изображение' }));
    expect(within(modal).getByRole('img', { name: 'Фотография процесса — полный размер' })).toHaveAttribute('src', 'https://storage.test/one-full?v=0'); fireEvent.keyDown(document, { key: 'ArrowLeft' }); expect(within(modal).getByRole('img', { name: 'Обложка — полный размер' })).toBeInTheDocument();
    fireEvent(modal, new Event('cancel', { cancelable: true })); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('supports zoom buttons, keyboard, pointer panning, pinch and reset', async () => {
    mount(<EmbroideryImageViewer images={[signPhoto(base)]} initialId="cover" onRefresh={vi.fn()} onClose={vi.fn()} />); const stage = screen.getByRole('region', { name: 'Изображение с увеличением' }); const image = screen.getByRole('img');
    Object.defineProperties(image, { offsetWidth: { configurable: true, value: 400 }, offsetHeight: { configurable: true, value: 300 } }); Object.defineProperties(stage, { clientWidth: { configurable: true, value: 400 }, clientHeight: { configurable: true, value: 300 } });
    fireEvent.click(screen.getByRole('button', { name: 'Увеличить' })); expect(screen.getByLabelText('Масштаб')).toHaveTextContent('150%'); fireEvent.keyDown(document, { key: '+' }); expect(screen.getByLabelText('Масштаб')).toHaveTextContent('200%');
    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100 }); fireEvent.pointerMove(stage, { pointerId: 1, clientX: 150, clientY: 140 }); expect(image.style.transform).toContain('translate(50px, 40px)');
    fireEvent.pointerDown(stage, { pointerId: 2, clientX: 250, clientY: 140 }); fireEvent.pointerMove(stage, { pointerId: 2, clientX: 350, clientY: 140 }); expect(screen.getByLabelText('Масштаб')).toHaveTextContent('400%');
    fireEvent.click(screen.getByRole('button', { name: 'Сбросить масштаб' })); expect(image.style.transform).toBe('translate(0px, 0px) scale(1)');
    expect(screen.queryByRole('button', { name: /Удалить|Загрузить/ })).not.toBeInTheDocument();
  });
  it('refreshes expired links before opening without uploading or processing a file again', async () => {
    const now = Date.now(); const clock = vi.spyOn(Date, 'now').mockReturnValue(now); mount(); const open = await screen.findByRole('button', { name: 'Открыть: Обложка вышивки «Лес»' });
    clock.mockReturnValue(now + 301000); version = 1; fireEvent.click(open); const modal = await screen.findByRole('dialog');
    expect(within(modal).getByRole('img')).toHaveAttribute('src', 'https://storage.test/cover-full?v=1'); expect(reads('/cover')).toHaveLength(2); expect(writes()).toHaveLength(0); clock.mockRestore();
  });
  it('refreshes a failed thumbnail through GET and recovers from a broken link', async () => {
    mount(); fireEvent.error(await screen.findByRole('img', { name: 'Обложка вышивки «Лес»' })); version = 1; fireEvent.click(screen.getByRole('button', { name: 'Обновить изображение' }));
    await waitFor(() => expect(screen.getByRole('img', { name: 'Обложка вышивки «Лес»' })).toHaveAttribute('src', 'https://storage.test/cover-thumb?v=1')); expect(writes()).toHaveLength(0);
  });
});
