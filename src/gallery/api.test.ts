import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GalleryItem, GalleryPage } from './model';
import { item, page } from './testFixtures';
interface Definition {
  keepUnusedDataFor?: number;
  forceRefetch?: (input: { endpointState: { data: unknown } }) => boolean;
  queryFn?: (arg: unknown, api: unknown, extra: unknown, baseQuery: (request: unknown) => Promise<{ data?: unknown; error?: unknown }>) => Promise<unknown>;
  onQueryStarted?: (arg: unknown, context: { dispatch: (action: unknown) => void; queryFulfilled: Promise<{ data: unknown }> }) => Promise<void>;
}
const mocks = vi.hoisted(() => ({ definitions: {} as Record<string, Definition>, report: undefined as GalleryItem | undefined, list: undefined as GalleryPage | undefined, patches: vi.fn() }));
vi.mock('@/app/api', () => {
  const util = { updateQueryData: (endpoint: string, arg: unknown, recipe: (value: unknown) => void) => {
    mocks.patches(endpoint, arg); const value = endpoint === 'gallery' ? mocks.list : mocks.report; if (value) recipe(value); return { type: 'cache/patch' };
  } };
  return { api: { util, injectEndpoints: ({ endpoints }: { endpoints: (builder: { query: (definition: Definition) => Definition; mutation: (definition: Definition) => Definition }) => Record<string, Definition> }) => {
    mocks.definitions = endpoints({ query: definition => definition, mutation: definition => definition }); return { util };
  } } };
});
import './api';
beforeEach(() => { vi.clearAllMocks(); mocks.report = item(); mocks.list = page([item(), item('other')]); });
describe('gallery URL cache and per-photo refresh', () => {
  it('keeps list and original query data for bounded route revisits', () => {
    expect(mocks.definitions.gallery.keepUnusedDataFor).toBe(180); expect(mocks.definitions.publicReport.keepUnusedDataFor).toBe(180);
  });
  it('requests fresh data on remount if a presigned URL is expired', () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-25T12:02:00Z'));
    const report = { ...item(), startPhotoUrl: 'https://storage.test/x?X-Amz-Date=20261125T120000Z&X-Amz-Expires=60' };
    expect(mocks.definitions.publicReport.forceRefetch!({ endpointState: { data: report } })).toBe(true);
    expect(mocks.definitions.publicReport.forceRefetch!({ endpointState: { data: item() } })).toBe(false);
  });
  it('uses the original endpoint for an original and the filtered list for a thumbnail', async () => {
    const query = mocks.definitions.refreshGalleryPhoto.queryFn!;
    const original = vi.fn().mockResolvedValue({ data: item() }); const originalResult = await query({ id: 'public-report', photo: 'start' }, {}, {}, original);
    expect(original).toHaveBeenCalledWith({ url: '/reports/gallery/public-report' }); expect(originalResult).toEqual({ data: { url: item().startPhotoUrl } });
    const list = vi.fn().mockResolvedValue({ data: page() }); const filter = { page: 2, authorId: item().authorId };
    const thumbResult = await query({ id: 'public-report', photo: 'start', list: filter }, {}, {}, list);
    expect(list).toHaveBeenCalledWith({ url: `/reports/gallery?page=2&limit=12&authorId=${item().authorId}` }); expect(thumbResult).toEqual({ data: { url: item().startThumbnailUrl } });
  });
  it('patches only the requested original URL, preserving successful links for remounts', async () => {
    const before = { ...mocks.report! }; await mocks.definitions.refreshGalleryPhoto.onQueryStarted!({ id: 'public-report', photo: 'start' }, { dispatch: vi.fn(), queryFulfilled: Promise.resolve({ data: { url: 'https://storage.test/new' } }) });
    expect(mocks.report).toEqual({ ...before, startPhotoUrl: 'https://storage.test/new' }); expect(mocks.patches).toHaveBeenCalledExactlyOnceWith('publicReport', 'public-report');
  });
  it('patches only the requested thumbnail in the matching filter/page cache', async () => {
    const before = structuredClone(mocks.list!); const filter = { page: 1, authorId: item().authorId };
    await mocks.definitions.refreshGalleryPhoto.onQueryStarted!({ id: 'public-report', photo: 'finish', list: filter }, { dispatch: vi.fn(), queryFulfilled: Promise.resolve({ data: { url: 'https://storage.test/new-thumb' } }) });
    expect(mocks.list!.data[0]).toEqual({ ...before.data[0], finishThumbnailUrl: 'https://storage.test/new-thumb' }); expect(mocks.list!.data[1]).toEqual(before.data[1]); expect(mocks.patches).toHaveBeenCalledExactlyOnceWith('gallery', filter);
  });
  it('retains successful cache entries after refresh errors and does not auto-invalidate the gallery', async () => {
    const before = { ...mocks.report! }; await mocks.definitions.refreshGalleryPhoto.onQueryStarted!({ id: 'public-report', photo: 'start' }, { dispatch: vi.fn(), queryFulfilled: Promise.reject({ status: 503 }) }); expect(mocks.report).toEqual(before); expect(mocks.patches).not.toHaveBeenCalled(); expect(mocks.definitions.refreshGalleryPhoto).not.toHaveProperty('invalidatesTags');
  });
});
