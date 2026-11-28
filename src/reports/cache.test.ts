import { describe, expect, it } from 'vitest';
import { api } from '@/app/api';
import { reportsApi, submittedCacheActions, createdCacheAction } from './api';
import { detail, report } from '@/pages/__tests__/fixtures';

describe('submission cache contract', () => {
  it('inserts a created draft into the own-report cache while retaining pending reports', () => {
    const draft = detail(report('draft', 'created'));
    const existing = [report('pending'), report('inReview')];
    const state = reportsApi.reducer(undefined, createdCacheAction(draft, existing));
    expect(reportsApi.endpoints.myReports.select()({ api: state }).data).toEqual([draft, ...existing]);
    expect(reportsApi.endpoints.report.select('created')({ api: state }).data).toEqual(draft);
    const repeated = reportsApi.reducer(state, createdCacheAction(draft, [draft, ...existing]));
    expect(reportsApi.endpoints.myReports.select()({ api: repeated }).data).toHaveLength(3);
  });
  it('immediately marks the submitted draft pending in the list, so home can offer another word', () => {
    const draft = detail(report('draft', 'same-id')); const pending = { ...draft, status: 'pending' as const };
    const initial = reportsApi.reducer(undefined, createdCacheAction(draft, []));
    const [updated] = submittedCacheActions(pending, [draft]); const state = reportsApi.reducer(initial, updated);
    expect(reportsApi.endpoints.myReports.select()({ api: state }).data).toEqual([pending]);
    expect(reportsApi.endpoints.myReports.select()({ api: state }).data?.some(item => item.status === 'draft')).toBe(false);
  });
  it('immediately installs the pending detail, then invalidates list/detail/user data', () => {
    const pending = detail(report('pending', 'same-id'));
    const [upsert, invalidate] = submittedCacheActions(pending);
    const state = reportsApi.reducer(undefined, upsert);
    expect(reportsApi.endpoints.report.select('same-id')({ api: state }).data).toEqual(pending);
    expect(invalidate).toEqual(api.util.invalidateTags(['Reports', { type: 'Report', id: 'same-id' }, 'User']));
  });
});
