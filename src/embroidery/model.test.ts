import { describe, expect, it } from 'vitest';
import { createPayload, defaults, embroideryError } from './model';

const values = (extra: Record<string, string> = {}) => ({ ...defaults, title: '  Лесная сказка  ', ...extra });
describe('embroidery creation payload', () => {
  it('trims the title and keeps planned/stitches/public defaults with unknown plans omitted', () => {
    const body = createPayload(values({ totalCrosses: '', totalBeads: '0' }));
    expect(body).toMatchObject({ title: 'Лесная сказка', status: 'planned', trackingMode: 'stitches', visibility: 'public', totalBeads: 0 });
    expect(body).not.toHaveProperty('totalCrosses'); expect(body).not.toHaveProperty('initialPercentage');
  });
  it('requires a nonblank name', () => { expect(() => createPayload(values({ title: ' ' }))).toThrow('название'); });
  it.each(['-1', '1.5', '2147483648'])('rejects invalid quantities %s', totalCrosses => { expect(() => createPayload(values({ totalCrosses }))).toThrow('целым'); });
  it('sends initial stitches and converts hours/minutes without a diary entry', () => {
    expect(createPayload(values({ status: 'inProgress', initialCrosses: '200', initialHalfCrosses: '5', hours: '2', minutes: '15' }))).toMatchObject({ initialCrosses: 200, initialHalfCrosses: 5, initialMinutes: 135 });
  });
  it('ignores retained initial inputs for planned work', () => {
    const body = createPayload(values({ initialCrosses: '20', initialPercentage: '12', hours: '3' }));
    expect(body).not.toHaveProperty('initialCrosses'); expect(body).not.toHaveProperty('initialPercentage'); expect(body).not.toHaveProperty('initialMinutes');
  });
  it('sends percentages as exact decimal strings and excludes all stitch fields', () => {
    const body = createPayload(values({ trackingMode: 'percentage', status: 'paused', initialPercentage: '12.3456', totalCrosses: '900', initialCrosses: '40' }));
    expect(body.initialPercentage).toBe('12.3456'); expect(body).not.toHaveProperty('totalCrosses'); expect(body).not.toHaveProperty('initialCrosses');
  });
  it.each(['100.0001', '-1', '2.12345'])('rejects invalid percentage %s', initialPercentage => { expect(() => createPayload(values({ trackingMode: 'percentage', status: 'inProgress', initialPercentage }))).toThrow('Готовность'); });
  it.each([['year', '2010'], ['month', '2010-09'], ['day', '2010-09-14']])('preserves %s precision', (datePrecision, completedAt) => {
    expect(createPayload(values({ status: 'completed', datePrecision, completedAt })).completedAt).toBe(completedAt);
  });
  it('allows a completed historical project without date or diary', () => { const body = createPayload(values({ status: 'completed' })); expect(body.status).toBe('completed'); expect(body).not.toHaveProperty('completedAt'); });
  it.each(['2020-02-30', '2999-01-01'])('rejects invalid or future dates %s', completedAt => { expect(() => createPayload(values({ status: 'completed', completedAt }))).toThrow('дату'); });
  it('uses designer IDs, private visibility and exact dimensions', () => { expect(createPayload(values({ visibility: 'private', finishedWidthCm: '12.3456' }), { id: 'd1', name: 'Риолис' })).toMatchObject({ designerId: 'd1', visibility: 'private', finishedWidthCm: '12.3456' }); });
  it('reports limits and authentication safely', () => {
    expect(embroideryError({ status: 409, code: 'EMBROIDERY_STATUS_LIMIT_REACHED' })).toContain('лимит');
    expect(embroideryError({ status: 401 })).toContain('Войдите');
    expect(embroideryError({ status: 500, message: 'PostgreSQL secret' })).not.toContain('PostgreSQL');
  });
});
