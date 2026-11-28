import { api } from '@/app/api';
import type { CreateProject, Designer, ListParams, Page, Project, ProjectListItem, ProjectSummary } from './model';
import type { PatchProject, ProgressResponse, StatusDate, StatusEvent, TransitionTarget } from './lifecycle';
import type { Entry, EntryInput } from './diaryModel';
import type { ForecastResponse, StatisticsParams, StatisticsResponse } from './analyticsModel';
import { signPhoto, type CoverType, type Photo, type SignedPhoto } from './photoModel';

const projectTags = (id: string) => ['EmbroideryProjects' as const, { type: 'EmbroideryProject' as const, id }, { type: 'EmbroideryProjects' as const, id: 'statistics' }];
const imageTags = (id: string) => ['EmbroideryProjects' as const, { type: 'EmbroideryProject' as const, id }, { type: 'EmbroideryImages' as const, id }];

export const embroideryApi = api.injectEndpoints({ endpoints: builder => ({
  embroideryEntries: builder.query<Page<Entry>, { id: string; page: number }>({
    query: ({ id, page }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/entries?${new URLSearchParams({ page: String(page), limit: '24' })}`, protected: true }),
    providesTags: (_data, _error, { id }) => [{ type: 'EmbroideryProject', id }],
  }),
  embroideryEntry: builder.query<Entry, { id: string; entryId: string }>({
    query: ({ id, entryId }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/entries/${encodeURIComponent(entryId)}`, protected: true }),
    providesTags: (_data, _error, { id }) => [{ type: 'EmbroideryProject', id }],
  }),
  createEmbroideryEntry: builder.mutation<Entry, { id: string; input: EntryInput }>({
    query: ({ id, input }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/entries`, body: input, protected: true }),
    invalidatesTags: (result, _error, { id }) => result ? projectTags(id) : [],
  }),
  updateEmbroideryEntry: builder.mutation<Entry, { id: string; entryId: string; input: EntryInput }>({
    query: ({ id, entryId, input }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/entries/${encodeURIComponent(entryId)}`, method: 'PATCH', body: input, protected: true }),
    invalidatesTags: (result, _error, { id }) => result ? projectTags(id) : [],
  }),
  deleteEmbroideryEntry: builder.mutation<void, { id: string; entryId: string; timeZone: string }>({
    query: ({ id, entryId, timeZone }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/entries/${encodeURIComponent(entryId)}?${new URLSearchParams({ timeZone })}`, method: 'DELETE', protected: true }),
    invalidatesTags: (_result, error, { id }) => error ? [] : projectTags(id),
  }),
  embroideryProjectStatistics: builder.query<StatisticsResponse, { id: string; params: StatisticsParams }>({
    query: ({ id, params }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/statistics?${new URLSearchParams({ ...params })}`, protected: true }),
    providesTags: (_data, _error, { id }) => [{ type: 'EmbroideryProject', id }],
  }),
  myEmbroideryStatistics: builder.query<StatisticsResponse, StatisticsParams>({
    query: params => ({ url: `/embroidery/statistics/my?${new URLSearchParams({ ...params })}`, protected: true }),
    providesTags: [{ type: 'EmbroideryProjects', id: 'statistics' }],
  }),
  embroideryProjectForecast: builder.query<ForecastResponse, { id: string; timeZone: string }>({
    query: ({ id, timeZone }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/forecast?${new URLSearchParams({ timeZone })}`, protected: true }),
    providesTags: (_data, _error, { id }) => [{ type: 'EmbroideryProject', id }],
  }),
  embroideryProjects: builder.query<Page<ProjectListItem>, ListParams>({
    query: params => ({ url: `/embroidery/projects/my?${new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined && value !== '').map(([key, value]) => [key, String(value)]))}`, protected: true }),
    providesTags: ['EmbroideryProjects'],
  }),
  embroideryProjectSummary: builder.query<ProjectSummary, void>({
    query: () => ({ url: '/embroidery/projects/my/summary', protected: true }),
    // Share list invalidation so successful creation and PATCH refresh both resources.
    providesTags: ['EmbroideryProjects'],
  }),
  embroideryProject: builder.query<Project, string>({
    query: id => ({ url: `/embroidery/projects/${encodeURIComponent(id)}`, protected: true }),
    providesTags: (_data, _error, id) => [{ type: 'EmbroideryProject', id }],
  }),
  embroideryProgress: builder.query<ProgressResponse, { id: string; timeZone: string }>({
    query: ({ id, timeZone }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/progress?${new URLSearchParams({ timeZone })}`, protected: true }),
    providesTags: (_data, _error, { id }) => [{ type: 'EmbroideryProject', id }],
  }),
  embroideryStatusEvents: builder.query<StatusEvent[], string>({
    query: id => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/status-events`, protected: true }),
    providesTags: (_data, _error, id) => [{ type: 'EmbroideryProject', id }],
  }),
  updateEmbroideryProject: builder.mutation<Project, { id: string; changes: PatchProject }>({
    query: ({ id, changes }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}`, method: 'PATCH', body: changes, protected: true }),
    invalidatesTags: (result, _error, { id }) => result ? projectTags(id) : [],
  }),
  transitionEmbroideryProject: builder.mutation<Project, { id: string; input: StatusDate & { status: TransitionTarget } }>({
    query: ({ id, input }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/status`, method: 'POST', body: input, protected: true }),
    invalidatesTags: (result, _error, { id }) => result ? projectTags(id) : [],
  }),
  completeEmbroideryProject: builder.mutation<Project, { id: string; input: StatusDate }>({
    query: ({ id, input }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/complete`, method: 'POST', body: input, protected: true }),
    invalidatesTags: (result, _error, { id }) => result ? projectTags(id) : [],
  }),
  correctEmbroideryStatusEvent: builder.mutation<StatusEvent[], { id: string; eventId: string; input: StatusDate }>({
    query: ({ id, eventId, input }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/status-events/${encodeURIComponent(eventId)}`, method: 'PATCH', body: input, protected: true }),
    invalidatesTags: (result, _error, { id }) => result ? projectTags(id) : [],
  }),
  embroideryCover: builder.query<SignedPhoto | null, string>({
    query: id => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/cover`, protected: true }),
    transformResponse: (photo: Photo | null) => photo ? signPhoto(photo) : null,
    keepUnusedDataFor: 60,
    providesTags: (_data, _error, id) => [{ type: 'EmbroideryImages', id }],
  }),
  embroideryPhotos: builder.query<{ data: SignedPhoto[] }, string>({
    query: id => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/photos`, protected: true }),
    transformResponse: (result: { data: Photo[] }) => ({ data: result.data.map(photo => signPhoto(photo)) }),
    keepUnusedDataFor: 60,
    providesTags: (_data, _error, id) => [{ type: 'EmbroideryImages', id }],
  }),
  uploadEmbroideryImage: builder.mutation<SignedPhoto, { id: string; target: 'cover' | 'photos'; file: File; type?: CoverType }>({
    query: ({ id, target, file, type }) => {
      const body = new FormData(); body.append('file', file); if (target === 'cover' && type) body.append('type', type);
      return { url: `/embroidery/projects/${encodeURIComponent(id)}/${target}`, method: 'POST', body, protected: true };
    },
    transformResponse: (photo: Photo) => signPhoto(photo),
    invalidatesTags: (result, _error, { id }) => result ? imageTags(id) : [],
  }),
  changeEmbroideryCoverType: builder.mutation<SignedPhoto, { id: string; type: CoverType }>({
    query: ({ id, type }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/cover`, method: 'PATCH', body: { type }, protected: true }),
    transformResponse: (photo: Photo) => signPhoto(photo),
    invalidatesTags: (result, _error, { id }) => result ? imageTags(id) : [],
  }),
  deleteEmbroideryImage: builder.mutation<void, { id: string; photoId?: string }>({
    query: ({ id, photoId }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}/${photoId ? `photos/${encodeURIComponent(photoId)}` : 'cover'}`, method: 'DELETE', protected: true }),
    invalidatesTags: (_result, error, { id }) => error ? [] : imageTags(id),
  }),
  createEmbroideryProject: builder.mutation<Project, CreateProject>({
    query: body => ({ url: '/embroidery/projects', body, protected: true }),
    invalidatesTags: result => result ? ['EmbroideryProjects'] : [],
    async onQueryStarted(_input, { dispatch, queryFulfilled }) {
      try { const { data } = await queryFulfilled; dispatch(embroideryApi.util.upsertQueryEntries([{ endpointName: 'embroideryProject', arg: data.id, value: data }])); }
      catch { /* Preserve the form for retry. */ }
    },
  }),
  pinEmbroideryProject: builder.mutation<Project, { id: string; isPinned: boolean; pinnedPosition?: number | null }>({
    query: ({ id, ...body }) => ({ url: `/embroidery/projects/${encodeURIComponent(id)}`, method: 'PATCH', body, protected: true }),
    invalidatesTags: (result, _error, { id }) => result ? ['EmbroideryProjects', { type: 'EmbroideryProject', id }] : [],
  }),
  embroideryDesigners: builder.query<Page<Designer>, { q: string; page: number }>({
    query: ({ q, page }) => ({ url: `/embroidery/designers?${new URLSearchParams({ ...(q.trim() ? { q: q.trim() } : {}), page: String(page) })}` }),
    providesTags: ['EmbroideryDesigners'],
  }),
  createEmbroideryDesigner: builder.mutation<{ designer: Designer; created: boolean; suggestions: Designer[] }, string>({
    query: name => ({ url: '/embroidery/designers', body: { name }, protected: true }),
    invalidatesTags: result => result ? ['EmbroideryDesigners'] : [],
  }),
}) });
export const { useEmbroideryPhotosQuery, useUploadEmbroideryImageMutation, useChangeEmbroideryCoverTypeMutation, useDeleteEmbroideryImageMutation, useEmbroideryEntriesQuery, useEmbroideryEntryQuery, useCreateEmbroideryEntryMutation, useUpdateEmbroideryEntryMutation, useDeleteEmbroideryEntryMutation, useEmbroideryProjectStatisticsQuery, useMyEmbroideryStatisticsQuery, useEmbroideryProjectForecastQuery, useEmbroideryProjectsQuery, useEmbroideryProjectSummaryQuery, useEmbroideryProjectQuery, useEmbroideryProgressQuery, useEmbroideryStatusEventsQuery, useUpdateEmbroideryProjectMutation, useTransitionEmbroideryProjectMutation, useCompleteEmbroideryProjectMutation, useCorrectEmbroideryStatusEventMutation, useEmbroideryCoverQuery, useCreateEmbroideryProjectMutation, usePinEmbroideryProjectMutation, useEmbroideryDesignersQuery, useCreateEmbroideryDesignerMutation } = embroideryApi;
