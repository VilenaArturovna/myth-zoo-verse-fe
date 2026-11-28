import { describe, expect, it } from 'vitest';
import { isPhotoExpired, oldestPhoto, PHOTO_MAX_BYTES, photoError, signPhoto, validatePhoto, type Photo } from './photoModel';
const photo: Photo = { id: 'a', type: 'process', mimeType: 'image/webp', sizeBytes: 10, width: 400, height: 300, url: 'https://storage.test/full', thumbnailUrl: 'https://storage.test/thumb', expiresIn: 300, uploadedAt: '2026-01-01T00:00:00Z', createdAt: '', updatedAt: '' };
describe('photo upload and signed link rules', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s up to exactly 5 MiB', type => { expect(validatePhoto(new File([new Uint8Array(PHOTO_MAX_BYTES)], 'work', { type }))).toBeNull(); });
  it('rejects oversized and empty files', () => { expect(validatePhoto(new File([new Uint8Array(PHOTO_MAX_BYTES + 1)], 'work.jpg', { type: 'image/jpeg' }))).toContain('5 МБ'); expect(validatePhoto(new File([], 'work.png', { type: 'image/png' }))).toContain('пуст'); });
  it.each(['image/gif', 'image/svg+xml', 'image/heic', 'image/heif', '', 'application/octet-stream'])('rejects unsupported MIME %s', type => { expect(validatePhoto(new File(['x'], 'work', { type }))).not.toBeNull(); });
  it('does not accept renamed HEIC files', () => { expect(validatePhoto(new File(['x'], 'phone.HEIC', { type: 'image/jpeg' }))).toContain('HEIC'); });
  it('records the deadline with a safety margin and caps it at five minutes', () => { expect(signPhoto(photo, 1000).expiresAt).toBe(296000); expect(signPhoto({ ...photo, expiresIn: 3600 }, 1000).expiresAt).toBe(296000); expect(isPhotoExpired(signPhoto(photo, 1000), 296000)).toBe(true); });
  it('identifies an oldest photo only with unambiguous valid timestamps', () => {
    const photos = [signPhoto(photo), signPhoto({ ...photo, id: 'b', uploadedAt: '2026-01-02T00:00:00Z' }), signPhoto({ ...photo, id: 'c', uploadedAt: '2026-01-03T00:00:00Z' })];
    expect(oldestPhoto([...photos].reverse())?.id).toBe('a'); expect(oldestPhoto([photos[0], { ...photos[1], uploadedAt: photo.uploadedAt }, photos[2]])).toBeUndefined(); expect(oldestPhoto([photos[0], photos[1], { ...photos[2], uploadedAt: 'invalid' }])).toBeUndefined();
  });
  it('does not expose unknown server or storage details', () => { expect(photoError({ status: 500, message: 'secret S3 key' })).not.toContain('secret'); expect(photoError({ status: 413 })).toContain('5 МБ'); expect(photoError({ status: 415 })).toContain('JPEG'); });
});
