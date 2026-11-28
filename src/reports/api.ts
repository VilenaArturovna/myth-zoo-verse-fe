import type { UnknownAction } from '@reduxjs/toolkit';
import { api } from '@/app/api';
import { ownerReport } from './model';
import type { ReportDetail, ReportSummary } from './types';
import type { PhotoType, ReportContent } from './editorModel';

export interface PhotoLink { reportId: string; type: PhotoType; url: string; expiresIn: number; expiresAt?: number }
export const mutationTags = (id: string) => ['Reports' as const, { type: 'Report' as const, id }];
export function createdCacheAction(report: ReportDetail, reports?: ReportSummary[]): UnknownAction {
  return reportsApi.util.upsertQueryEntries([
    { endpointName: 'report', arg: report.id, value: report },
    ...(reports ? [{ endpointName: 'myReports' as const, arg: undefined, value: [report, ...reports.filter(item => item.id !== report.id)] }] : []),
  ]);
}
export function submittedCacheActions(report: ReportDetail, reports?: ReportSummary[]): UnknownAction[] {
  return [
    reportsApi.util.upsertQueryEntries([{ endpointName: 'report', arg: report.id, value: report }, ...(reports ? [{ endpointName: 'myReports' as const, arg: undefined, value: reports.map(item => item.id === report.id ? report : item) }] : [])]),
    reportsApi.util.invalidateTags([...mutationTags(report.id), 'User']),
  ];
}

export const reportsApi = api.injectEndpoints({
  endpoints: builder => ({
    myReports: builder.query<ReportSummary[], void>({
      query: () => ({ url: '/reports/my', protected: true }),
      providesTags: ['Reports'],
    }),
    report: builder.query<ReportDetail, string>({
      query: id => ({ url: `/reports/${encodeURIComponent(id)}`, protected: true }),
      transformResponse: ownerReport,
      providesTags: (_result, _error, id) => [{ type: 'Report', id }],
    }),
    createReport: builder.mutation<ReportDetail, void>({
      query: () => ({ url: '/reports', method: 'POST', body: {}, protected: true }),
      transformResponse: ownerReport,
      invalidatesTags: result => result ? ['Reports'] : [],
      async onQueryStarted(_arg, { dispatch, getState, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const current = reportsApi.endpoints.myReports.select()(getState()).data;
          dispatch(createdCacheAction(data, current));
        } catch { /* The screen displays creation errors and checks for an existing draft. */ }
      },
    }),
    updateReport: builder.mutation<ReportDetail, { id: string; content: ReportContent }>({
      query: ({ id, content }) => ({ url: `/reports/${encodeURIComponent(id)}`, method: 'PATCH', body: content, protected: true }),
      transformResponse: ownerReport,
      invalidatesTags: (result, _error, { id }) => result ? mutationTags(id) : [],
    }),
    submitReport: builder.mutation<ReportDetail, string>({
      // All content and photo bindings are already persisted by their own endpoints.
      query: id => ({ url: `/reports/${encodeURIComponent(id)}/send-to-review`, method: 'PATCH', body: {}, protected: true }),
      transformResponse: ownerReport,
      invalidatesTags: (_result, error) => error ? [] : ['ReviewQueueCount'],
      async onQueryStarted(_id, { dispatch, getState, queryFulfilled }) {
        try { const { data } = await queryFulfilled; for (const action of submittedCacheActions(data, reportsApi.endpoints.myReports.select()(getState()).data)) dispatch(action); }
        catch { /* Keep the editable form available for retry. */ }
      },
    }),
    photo: builder.query<PhotoLink, { id: string; type: PhotoType }>({
      query: ({ id, type }) => ({ url: `/reports/${encodeURIComponent(id)}/photos/${type}`, protected: true }),
      // Retain signed links across editor visits, but never reuse them past expiry.
      keepUnusedDataFor: 60,
      transformResponse: (data: PhotoLink): PhotoLink => ({ ...data, expiresAt: Date.now() + data.expiresIn * 1000 }),
      providesTags: (_result, _error, { id, type }) => [{ type: 'Photo', id: `${id}:${type}` }],
    }),
    uploadPhoto: builder.mutation<{ reportId: string; type: PhotoType }, { id: string; type: PhotoType; file: File }>({
      query: ({ id, type, file }) => {
        const body = new FormData(); body.append('file', file);
        return { url: `/reports/${encodeURIComponent(id)}/photos/${type}`, method: 'POST', body, protected: true };
      },
      invalidatesTags: (result, _error, { id }) => result ? mutationTags(id) : [],
    }),
  }),
});

export const { useMyReportsQuery, useReportQuery, useCreateReportMutation, useUpdateReportMutation, useSubmitReportMutation, useLazyPhotoQuery, useUploadPhotoMutation } = reportsApi;
