import { describe, expect, it } from 'vitest';
import { galleryRequest, publicReportRequest } from './api';
import { galleryError, galleryPage, publicGalleryItem, publicGalleryPage, RETENTION_MS, retentionEnd, signedUrlExpiresAt, galleryPath } from './model';
import { item, page } from './testFixtures';

describe('public gallery contract', () => {
  it('retains only the explicit public DTO fields', () => {
    const report = item(); const projected = publicGalleryItem({ ...report, userId: 'secret-user', username: 'secret-name', email: 'secret-email', tgId: 123, photoUrl: 'secret-avatar', reviewerId: 'secret-reviewer', reviewerComment: 'secret-reason', userComment: 'secret-comment', history: [], startPhotoKey: 'secret-s3-key' });
    expect(projected).toEqual(report);
    for (const key of ['userId', 'username', 'email', 'tgId', 'photoUrl', 'reviewerId', 'reviewerComment', 'userComment', 'history', 'startPhotoKey']) expect(projected).not.toHaveProperty(key);
  });
  it('keeps backend order and pagination without sorting or accumulating pages', () => {
    const data = page([item('second'), item('first')], 2, 25);
    expect(publicGalleryPage({ ...data, internal: 'secret' })).toEqual(data);
  });
  it('uses only the actual public endpoints and page/limit parameters', () => {
    expect(galleryRequest({ page: 2 })).toEqual({ url: '/reports/gallery?page=2&limit=12' });
    expect(publicReportRequest('a/b')).toEqual({ url: '/reports/gallery/a%2Fb' });
    expect(galleryRequest({ page: 1 })).not.toHaveProperty('protected', true); expect(publicReportRequest('id')).not.toHaveProperty('protected', true);
  });
  it('encodes the real authorId filter rather than nicknames and keeps page links', () => {
    const authorId = item().authorId; expect(galleryRequest({ page: 2, authorId })).toEqual({ url: `/reports/gallery?page=2&limit=12&authorId=${authorId}` });
    expect(galleryPath(1, authorId)).toBe(`/gallery?authorId=${authorId}`); expect(galleryPath(2, authorId)).toBe(`/gallery?page=2&authorId=${authorId}`);
  });
  it('reads S3 URL validity without inventing expiry fields in the DTO', () => {
    expect(signedUrlExpiresAt('https://storage.test/a?X-Amz-Date=20261125T120000Z&X-Amz-Expires=300')).toBe(Date.parse('2026-11-25T12:05:00Z'));
    expect(signedUrlExpiresAt('https://storage.test/fallback')).toBeNull(); expect(signedUrlExpiresAt('broken')).toBeNull();
  });
  it.each([null, '-1', '0', '100001', '2.5', 'abc', '1e2'])('normalizes invalid page %s to the first page', value => { expect(galleryPage(value)).toBe(1); });
  it.each(['2', '100000'])('allows valid page %s', value => { expect(galleryPage(value)).toBe(Number(value)); });
  it('does not fabricate missing required photos or stitch counts', () => {
    expect(() => publicGalleryItem({ ...item(), startPhotoUrl: undefined })).toThrow();
    expect(() => publicGalleryItem({ ...item(), crosses: undefined })).toThrow();
  });
  it('rejects non-http photo URLs', () => { expect(() => publicGalleryItem({ ...item(), startPhotoUrl: 'javascript:secret()' })).toThrow(); });
  it('handles optional screenshots without a placeholder', () => {
    const { sagaScreenshotUrl: _url, ...report } = item(); expect(publicGalleryItem(report)).not.toHaveProperty('sagaScreenshotUrl');
  });
  it('uses exactly seven days for retention', () => { const date = '2026-11-01T00:00:00Z'; expect(retentionEnd(date)).toBe(Date.parse(date) + RETENTION_MS); });
  it('explains disabled storage without displaying raw provider errors', () => {
    expect(galleryError({ status: 503, message: 'private-provider-config' })).toBe('Все отчёты временно недоступны. Попробуйте позже.');
  });
  it('explains an unavailable public report', () => { expect(galleryError({ status: 404 })).toContain('срок хранения'); });
});
