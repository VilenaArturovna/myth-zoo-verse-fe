import { describe, it, expect } from 'vitest';
import { initialForm, normalizeStitches, parseContent, photosExpired, validatePhoto } from './editorModel';
import { detail, report } from '@/pages/__tests__/fixtures';
const zero = { crosses: 0, halfCrosses: 0, petits: 0, beads: 0, backstitch: 0 };

describe('stitch normalization', () => {
  it.each([['crosses', 100, 100], ['halfCrosses', 199, 100], ['backstitch', 200, 100], ['petits', 150, 100], ['beads', 149, 100]] as const)('normalizes %s', (field, value, expected) => {
    expect(normalizeStitches({ ...zero, [field]: value })).toBe(expected);
  });
  it('combines all stitch types and rounds only the total', () => { expect(normalizeStitches({ crosses: 10, halfCrosses: 3, backstitch: 4, petits: 2, beads: 3 })).toBe(17); });
  it.each([99, 100])('preserves the submission boundary %s', crosses => { expect(normalizeStitches({ ...zero, crosses })).toBe(crosses); });
  it('treats empty inputs as zero without trusting normalized client fields', () => {
    const form = initialForm(detail(report('draft'))); form.crosses = ''; form.halfCrosses = '';
    expect(parseContent(form)).toEqual({ ...zero, userComment: '' });
  });
  it.each(['-1', '1.5', '1e2', 'NaN', '9007199254740992', ' '])('rejects invalid integer input %s', input => {
    expect(parseContent({ ...initialForm(detail(report('draft'))), crosses: input })).toBeNull();
  });
  it('rejects an unsafe combined total even if each field is safe', () => {
    const form = initialForm(detail(report('draft'))); form.crosses = String(Number.MAX_SAFE_INTEGER); form.petits = String(Number.MAX_SAFE_INTEGER);
    expect(parseContent(form)).toBeNull();
  });
});

describe('photo validation and retention', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', type => { expect(validatePhoto(new File(['data'], 'photo', { type }))).toBeNull(); });
  it('rejects unsupported formats', () => { expect(validatePhoto(new File(['data'], 'photo.heic', { type: 'image/heic' }))).toContain('JPG'); });
  it('accepts exactly 5 MB and rejects larger files', () => {
    const file = new File(['data'], 'photo.jpg', { type: 'image/jpeg' });
    Object.defineProperty(file, 'size', { value: 5 * 1024 * 1024, configurable: true }); expect(validatePhoto(file)).toBeNull();
    Object.defineProperty(file, 'size', { value: 5 * 1024 * 1024 + 1 }); expect(validatePhoto(file)).toContain('5 МБ');
  });
  it('expires approved photos after seven days and keeps report metadata', () => {
    const approvedAt = '2026-01-01T00:00:00Z'; const end = Date.parse(approvedAt) + 7 * 86400000;
    expect(photosExpired({ status: 'approved', approvedAt }, end - 1)).toBe(false);
    expect(photosExpired({ status: 'approved', approvedAt }, end)).toBe(true);
    expect(photosExpired({ status: 'pending', approvedAt }, end)).toBe(false);
  });
});

it.each(['image/heic', 'image/heif'])('rejects report format %s', type => { expect(validatePhoto(new File(['data'], 'photo.jpg', { type }))).not.toBeNull(); });
