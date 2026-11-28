import { api } from '@/app/api';
import { anonymousReview, type ReviewDecision, type ReviewReport } from './model';

export interface ReviewQueueCountResponse { count: number }

export function decisionRequest({ id, action, reviewAssignmentId, reviewerComment }: ReviewDecision) {
  return {
    url: `/reports/${encodeURIComponent(id)}/${action}`, method: 'PATCH', protected: true,
    body: { reviewAssignmentId, ...(action === 'reject' ? { reviewerComment } : {}) },
  };
}
export const reviewDecisionTags = (id: string) => [
  'Reports' as const, 'User' as const, 'ReviewQueueCount' as const, { type: 'Report' as const, id },
  ...(['start', 'finish', 'screenshot'] as const).map(type => ({ type: 'Photo' as const, id: `${id}:${type}` })),
];
export const reviewApi = api.injectEndpoints({
  endpoints: builder => ({
    reviewQueueCount: builder.query<ReviewQueueCountResponse, string>({
      // The user ID scopes the local cache only; the server derives access from the session.
      query: () => ({ url: '/reports/review-queue/count', protected: true }),
      providesTags: ['ReviewQueueCount'],
    }),
    nextReview: builder.mutation<ReviewReport | null, void>({
      // This GET assigns work. A mutation trigger unwraps the response payload directly,
      // independent of query subscription/cache cleanup during the initial mount.
      async queryFn(_arg, _queryApi, _extra, baseQuery) {
        const result = await baseQuery({ url: '/reports/next', protected: true });
        if (result.error) return result.error.status === 404 ? { data: null } : { error: result.error };
        try { return { data: anonymousReview(result.data) }; }
        catch { return { error: { status: 502, code: 'INVALID_REVIEW_ASSIGNMENT' } }; }
      },
    }),
    reviewDecision: builder.mutation<void, ReviewDecision>({
      query: decisionRequest,
      // The decision response is not a queue assignment and may contain internal fields.
      transformResponse: () => undefined,
      invalidatesTags: (_result, error, { id }) => error ? [] : reviewDecisionTags(id),
    }),
  }),
});
export const { useReviewQueueCountQuery, useNextReviewMutation, useReviewDecisionMutation } = reviewApi;
