import { describe, expect, it } from 'vitest';
import { ownerReport, reportError, reportPath, reportPresentation, summarizeReports } from './model';
import { detail, report } from '@/pages/__tests__/fixtures';

describe('owner report model', () => {
  it('finds a draft anywhere without reordering or mutating the server list', () => {
    const reports = [report('rejected'), report('draft'), report('approved')];
    expect(summarizeReports(reports).draft).toBe(reports[1]); expect(reports.map(item => item.status)).toEqual(['rejected', 'draft', 'approved']);
  });
  it('derives an absent draft and waiting count only from returned data', () => {
    expect(summarizeReports([report('pending'), report('inReview'), report('pending'), report('rejected')])).toEqual({ draft: undefined, waiting: 3 });
  });
  it.each(['pending', 'inReview', 'approved'] as const)('does not allow an edit action for %s', status => {
    expect(reportPresentation(status)).toMatchObject({ editable: false, action: 'Посмотреть отчёт' });
  });
  it.each(['draft', 'rejected'] as const)('allows an owner action for %s', status => { expect(reportPresentation(status).editable).toBe(true); });
  it('retains photo keys but strips internal reviewer and author fields from the cache projection', () => {
    const data = { ...detail(report('rejected')), reviewerId: 'private-id', reviewerUsername: 'private-name', userId: 'private-user', startPhotoKey: 'start-object', finishPhotoKey: 'finish-object', screenshotPhotoKey: null };
    const projected = ownerReport(data);
    expect(projected).toMatchObject({ startPhotoKey: 'start-object', finishPhotoKey: 'finish-object', screenshotPhotoKey: null });
    expect(projected.reviewerComment).toBe('Не видно кодовое слово');
    for (const key of ['reviewerId', 'reviewerUsername', 'userId']) expect(projected).not.toHaveProperty(key);
  });
  it('encodes IDs in internal report links', () => { expect(reportPath('a/b')).toBe('/reports/a%2Fb'); });
  it('retains submittedAt in the owner-facing projection and does not fabricate it', () => {
    const value = { ...detail(report('pending')), submittedAt: '2026-11-15T15:00:00Z' }; expect(ownerReport(value).submittedAt).toBe(value.submittedAt);
    expect(ownerReport(detail(report('pending'))).submittedAt).toBeNull();
  });
  it('gives a safe error without echoing a server body', () => { expect(reportError({ status: 500, message: 'private-value' })).not.toContain('private-value'); });
});
