import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { api } from '@/app/api';
import { detail, report } from '@/pages/__tests__/fixtures';
import { reportsApi, useReportQuery } from './api';
import { PhotoField } from './PhotoField';
import type { ReportDetail } from './types';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/auth/session', () => ({ sessionClient: { request: mocks.request } }));
const types = ['start', 'finish', 'screenshot'] as const;
let current: ReportDetail;
let revision: number;
const stores: ReturnType<typeof makeStore>[] = [];
function makeStore() { return configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: getDefault => getDefault().concat(api.middleware) }); }
function Fields() {
  const { data } = useReportQuery('draft');
  return data && <>{types.map(type => <PhotoField key={type} report={data} type={type} editable compact />)}</>;
}
function mount(store = makeStore()) {
  stores.push(store);
  return { ...render(<Provider store={store}><Fields /></Provider>), store };
}
const photoReads = () => mocks.request.mock.calls.filter(([url, options]) => url.includes('/photos/') && options.method === 'GET');

beforeEach(() => {
  vi.clearAllMocks(); revision = 0;
  current = detail(report('draft'));
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:preview') });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  mocks.request.mockImplementation(async (url: string, options: RequestInit) => {
    if (url === '/reports/draft') return { ...current };
    const type = url.split('/').at(-1) as typeof types[number];
    if (options.method === 'POST') {
      current = { ...current, [`${type}PhotoKey`]: `uploaded-${++revision}` };
      return { reportId: 'draft', type };
    }
    return { reportId: 'draft', type, url: `https://storage.test/${type}/${revision}`, expiresIn: 60 };
  });
});
afterEach(() => { for (const store of stores.splice(0)) store.dispatch(api.util.resetApiState()); });

describe('photo query cache and report metadata', () => {
  it.each([
    [[], {}],
    [['start'], { startPhotoKey: 'start-key' }],
    [types, { startPhotoKey: 'start-key', finishPhotoKey: 'finish-key', screenshotPhotoKey: 'screen-key' }],
  ] as const)('only issues GETs for existing keys: %j', async (expected, keys) => {
    current = { ...current, ...keys }; mount();
    await screen.findByRole('region', { name: 'Стартовое фото' });
    await waitFor(() => expect(screen.queryAllByRole('img')).toHaveLength(expected.length));
    expect(photoReads().map(([url]) => url.split('/').at(-1))).toEqual(expected);
  });
  it('refreshes report keys after upload and fetches only that new image', async () => {
    const { store } = mount(); await screen.findByText('Стартовое фото');
    const file = new File(['image'], 'finish.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Выбрать файл: Финишное фото'), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByAltText('Финишное фото')).toHaveAttribute('src', 'https://storage.test/finish/1'));
    await waitFor(() => expect(reportsApi.endpoints.report.select('draft')(store.getState()).data?.finishPhotoKey).toBe('uploaded-1'));
    expect(photoReads().map(([url]) => url)).toEqual(['/reports/draft/photos/finish']);
    expect(mocks.request.mock.calls.filter(([url]) => url === '/reports/draft')).toHaveLength(2);
    // The refreshed DTO, including its new key, is retained in RTK Query.
    const state = reportsApi.endpoints.report.select('draft')(store.getState());
    expect(state.data).toMatchObject({ finishPhotoKey: 'uploaded-1' });
  });
  it('reuses a valid signed URL when reopening, then refreshes an expired cached URL', async () => {
    current = { ...current, startPhotoKey: 'start-key' };
    const first = mount(); await screen.findByRole('img');
    const startTime = Date.now(); first.unmount();
    const second = mount(first.store); await screen.findByRole('img');
    expect(photoReads()).toHaveLength(1); second.unmount();
    vi.spyOn(Date, 'now').mockReturnValue(startTime + 61000); revision = 1;
    mount(first.store);
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('src', 'https://storage.test/start/1'));
    expect(photoReads()).toHaveLength(2);
  });
});
