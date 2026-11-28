import { describe, expect, it } from 'vitest';
import { anonymousReview, ambiguousDecision, secondsRemaining, timerText } from './model';
import { decisionRequest, reviewDecisionTags } from './api';
import { assignment } from './testFixtures';

describe('review contract', () => {
  it('projects only review content and assignment, dropping author, reviewer and object keys', () => {
    const safe = assignment();
    const projected = anonymousReview({ ...safe, status: 'inReview', userId: 'private-author', username: 'private-name', email: 'private-email', tgId: 99, reviewerId: 'private-reviewer', startPhotoKey: 'secret-key' });
    expect(projected).toEqual(safe);
    for (const key of ['userId', 'username', 'email', 'tgId', 'reviewerId', 'startPhotoKey']) expect(projected).not.toHaveProperty(key);
  });
  it('rejects a missing assignment or invalid absolute deadline', () => {
    expect(() => anonymousReview({ ...assignment(), status: 'inReview', reviewAssignmentId: null })).toThrow();
    expect(() => anonymousReview({ ...assignment(), status: 'inReview', reviewExpiresAt: 'bad' })).toThrow();
  });
  it('retains the backend creation and last submission timestamps without changing the assignment', () => {
    const safe = assignment(); const createdAt = '2026-11-15T12:00:00Z', submittedAt = '2026-11-16T13:00:00Z';
    const projected = anonymousReview({ ...safe, status: 'inReview', createdAt, submittedAt });
    expect(projected).toEqual({ ...safe, createdAt, submittedAt }); expect(projected.reviewExpiresAt).toBe(safe.reviewExpiresAt); expect(projected.reviewAssignmentId).toBe(safe.reviewAssignmentId);
  });
  it.each(['approve', 'skip'] as const)('sends only the backend assignment ID for %s', action => {
    expect(decisionRequest({ id: 'report', reviewAssignmentId: 'assignment', action, reviewerComment: 'ignored' })).toEqual({ url: `/reports/report/${action}`, method: 'PATCH', protected: true, body: { reviewAssignmentId: 'assignment' } });
  });
  it('sends the rejection comment with the same report and assignment', () => {
    expect(decisionRequest({ id: 'report', action: 'reject', reviewAssignmentId: 'current-id', reviewerComment: 'Исправьте фото' }).body).toEqual({ reviewAssignmentId: 'current-id', reviewerComment: 'Исправьте фото' });
  });
  it('invalidates related user/list/detail/photo data without auto-fetching the assignment query', () => {
    expect(reviewDecisionTags('report')).toEqual(['Reports', 'User', 'ReviewQueueCount', { type: 'Report', id: 'report' }, { type: 'Photo', id: 'report:start' }, { type: 'Photo', id: 'report:finish' }, { type: 'Photo', id: 'report:screenshot' }]);
  });
  it('calculates remaining time from the absolute backend expiry', () => {
    const now = Date.parse('2026-11-16T00:00:00Z'); const expires = new Date(now + 123500).toISOString();
    expect(timerText(secondsRemaining(expires, now))).toBe('02:04');
    expect(timerText(secondsRemaining(expires, now + 60000))).toBe('01:04');
    expect(secondsRemaining(expires, now + 130000)).toBe(0);
  });
  it.each([0, 500, 502, 503, 'FETCH_ERROR'])('reconciles uncertain outcomes for %s', status => { expect(ambiguousDecision({ status })).toBe(true); });
  it.each([400, 403, 409, 413, 429])('does not classify a known rejection %s as a lost response', status => { expect(ambiguousDecision({ status })).toBe(false); });
});
