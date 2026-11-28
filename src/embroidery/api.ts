import { api } from '@/app/api';
import type { CreateProject, Designer, ListParams, Page, Project, ProjectListItem, ProjectSummary } from './model';
import type { PatchProject, ProgressResponse, StatusDate, StatusEvent, TransitionTarget } from './lifecycle';

const projectTags = (id: string) => ['EmbroideryProjects' as const, { type: 'EmbroideryProject' as const, id }];

export const embroideryApi = api.injectEndpoints({ endpoints: builder => ({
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
  embroideryCover: builder.query<{ id: string; thumbnailUrl: string; expiresIn: number } | null, { projectId: string; coverId: string }>({
    query: ({ projectId }) => ({ url: `/embroidery/projects/${encodeURIComponent(projectId)}/cover`, protected: true }),
    keepUnusedDataFor: 60,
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
export const { useEmbroideryProjectsQuery, useEmbroideryProjectSummaryQuery, useEmbroideryProjectQuery, useEmbroideryProgressQuery, useEmbroideryStatusEventsQuery, useUpdateEmbroideryProjectMutation, useTransitionEmbroideryProjectMutation, useCompleteEmbroideryProjectMutation, useCorrectEmbroideryStatusEventMutation, useEmbroideryCoverQuery, useCreateEmbroideryProjectMutation, usePinEmbroideryProjectMutation, useEmbroideryDesignersQuery, useCreateEmbroideryDesignerMutation } = embroideryApi;
