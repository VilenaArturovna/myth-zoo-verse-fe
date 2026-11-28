import { api } from '@/app/api';
import type { Page } from './model';
import { catalogQuery, publicProject, type CatalogFilters, type PublicProject } from './catalogModel';
import { signPhoto, type Photo, type SignedPhoto } from './photoModel';

export const catalogApi = api.injectEndpoints({ endpoints: builder => ({
  embroideryCatalog: builder.infiniteQuery<Page<PublicProject>, CatalogFilters, number>({
    infiniteQueryOptions: {
      initialPageParam: 1,
      getNextPageParam: (lastPage, _pages, lastPageParam) => lastPageParam * lastPage.limit < lastPage.total && lastPageParam < 100000 ? lastPageParam + 1 : undefined,
    },
    query: ({ queryArg, pageParam }) => ({ url: `/embroidery/catalog?${catalogQuery(queryArg, pageParam)}` }),
    transformResponse: (page: Page<PublicProject>) => ({ ...page, data: page.data.map(publicProject) }),
    keepUnusedDataFor: 600,
    providesTags: [{ type: 'EmbroideryProjects', id: 'catalog' }],
  }),
  publicEmbroideryProject: builder.query<PublicProject, string>({
    query: id => ({ url: `/embroidery/catalog/${encodeURIComponent(id)}` }),
    transformResponse: publicProject,
    providesTags: [{ type: 'EmbroideryProjects', id: 'catalog' }],
  }),
  publicEmbroideryCover: builder.query<SignedPhoto | null, string>({
    query: id => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/cover` }),
    transformResponse: (photo: Photo | null) => photo ? signPhoto(photo) : null,
    keepUnusedDataFor: 60,
    providesTags: (_data, _error, id) => [{ type: 'EmbroideryImages', id: `public:${id}` }],
  }),
  publicEmbroideryPhotos: builder.query<{ data: SignedPhoto[] }, string>({
    query: id => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/photos` }),
    transformResponse: (result: { data: Photo[] }) => ({ data: result.data.map(photo => signPhoto(photo)) }),
    keepUnusedDataFor: 60,
    providesTags: (_data, _error, id) => [{ type: 'EmbroideryImages', id: `public:${id}` }],
  }),
}) });
export const { useEmbroideryCatalogInfiniteQuery, usePublicEmbroideryProjectQuery, usePublicEmbroideryCoverQuery, usePublicEmbroideryPhotosQuery } = catalogApi;
