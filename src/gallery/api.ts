import { api } from '@/app/api';
import { GALLERY_LIMIT, GALLERY_CACHE_SECONDS, galleryLinksExpired, photoUrl, publicGalleryItem, publicGalleryPage, type GalleryFilter, type GalleryItem, type GalleryPage, type GalleryPhotoType } from './model';

export function galleryRequest({ page, authorId }: GalleryFilter) {
  const params = new URLSearchParams({ page: String(page), limit: String(GALLERY_LIMIT) });
  if (authorId) params.set('authorId', authorId);
  return { url: `/reports/gallery?${params}` };
}
export function publicReportRequest(id: string) { return { url: `/reports/gallery/${encodeURIComponent(id)}` }; }
export interface PhotoRefresh { id: string; photo: GalleryPhotoType; list?: GalleryFilter }
export const galleryApi = api.injectEndpoints({
  endpoints: builder => ({
    gallery: builder.query<GalleryPage, GalleryFilter>({
      query: galleryRequest, transformResponse: publicGalleryPage, keepUnusedDataFor: GALLERY_CACHE_SECONDS,
      forceRefetch: ({ endpointState }) => galleryLinksExpired(endpointState?.data as GalleryPage | undefined),
    }),
    publicReport: builder.query<GalleryItem, string>({
      query: publicReportRequest, transformResponse: publicGalleryItem, keepUnusedDataFor: GALLERY_CACHE_SECONDS,
      forceRefetch: ({ endpointState }) => galleryLinksExpired(endpointState?.data as GalleryItem | undefined),
    }),
    // The backend refreshes several links per GET; update only the failed image in the shared cache.
    refreshGalleryPhoto: builder.mutation<{ url: string }, PhotoRefresh>({
      async queryFn(arg, _api, _extra, baseQuery) {
        const result = await baseQuery(arg.list ? galleryRequest(arg.list) : publicReportRequest(arg.id));
        if (result.error) return { error: result.error };
        try {
          const report = arg.list ? publicGalleryPage(result.data).data.find(item => item.id === arg.id) : publicGalleryItem(result.data);
          const url = report && photoUrl(report, arg.photo, !!arg.list);
          return url ? { data: { url } } : { error: { status: 404 } };
        } catch { return { error: { status: 502 } }; }
      },
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const field = arg.photo === 'screenshot' ? 'sagaScreenshotUrl' : arg.list ? arg.photo === 'start' ? 'startThumbnailUrl' : 'finishThumbnailUrl' : arg.photo === 'start' ? 'startPhotoUrl' : 'finishPhotoUrl';
          if (arg.list) dispatch(galleryApi.util.updateQueryData('gallery', arg.list, page => { const report = page.data.find(item => item.id === arg.id); if (report) report[field] = data.url; }));
          else dispatch(galleryApi.util.updateQueryData('publicReport', arg.id, report => { report[field] = data.url; }));
        } catch { /* Retain successful images and show the failure inside the requested photo. */ }
      },
    }),
  }),
});
export const { useGalleryQuery, usePublicReportQuery, useRefreshGalleryPhotoMutation } = galleryApi;
