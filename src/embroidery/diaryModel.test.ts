import { describe, expect, it } from 'vitest';
import { activeEntryDay, entryPayload, entryValues, formatDuration, groupEntries } from './diaryModel';
import { calendarToday, type StatusEvent } from './lifecycle';
import type { Project } from './model';
const project: Project = { id: 'p', title: 'Лес', status: 'inProgress', trackingMode: 'stitches', designer: null, visibility: 'private', startedAt: '2020-01-10', completedAt: null, createdAt: '', updatedAt: '', cover: null, isPinned: false, pinnedPosition: null, progressPercentage: null };
const events: StatusEvent[] = [
  { id: '0', projectId: 'p', sequence: 0, previousStatus: null, newStatus: 'planned', effectiveDate: null },
  { id: '1', projectId: 'p', sequence: 1, previousStatus: 'planned', newStatus: 'inProgress', effectiveDate: '2020-01-10' },
  { id: '2', projectId: 'p', sequence: 2, previousStatus: 'inProgress', newStatus: 'paused', effectiveDate: '2020-01-12' },
  { id: '3', projectId: 'p', sequence: 3, previousStatus: 'paused', newStatus: 'inProgress', effectiveDate: '2020-01-15' },
  { id: '4', projectId: 'p', sequence: 4, previousStatus: 'inProgress', newStatus: 'abandoned', effectiveDate: '2020-01-15' },
];
const entry = { id: 'e', reportDate: '2020-01-11', deltaCrosses: 10, deltaHalfCrosses: 0, deltaPetits: 0, deltaBeads: 0, deltaBackstitch: 0, minutes: 125, createdAt: '', updatedAt: '' };
describe('diary dates and exact payloads', () => {
  it('defaults to the local calendar day with unknown time and zero increments', () => { const values = entryValues(); expect(values.reportDate).toBe(calendarToday()); expect(entryPayload(values, 'stitches')).toMatchObject({ minutes: null, deltaCrosses: 0, deltaHalfCrosses: 0, deltaPetits: 0, deltaBeads: 0, deltaBackstitch: 0 }); });
  it('preserves all five increments and converts hours and minutes', () => { expect(entryPayload({ ...entryValues(), deltaCrosses: '1', deltaHalfCrosses: '2', deltaPetits: '3', deltaBeads: '4', deltaBackstitch: '5', hours: '2', minutes: '15' }, 'stitches')).toMatchObject({ deltaCrosses: 1, deltaHalfCrosses: 2, deltaPetits: 3, deltaBeads: 4, deltaBackstitch: 5, minutes: 135 }); });
  it('distinguishes explicit zero from unknown time, including removal on PATCH', () => {
    expect(entryPayload({ ...entryValues(), hours: '0', minutes: '0' }, 'stitches').minutes).toBe(0);
    expect(entryPayload({ ...entryValues(entry), hours: '', minutes: '' }, 'stitches', entry)).toMatchObject({ minutes: null });
    expect(entryPayload(entryValues(entry), 'stitches', entry)).toEqual({ timeZone: expect.any(String) });
  });
  it('sends a percentage delta as an exact string and excludes stitch fields', () => {
    const body = entryPayload({ ...entryValues(), deltaCrosses: '100', deltaPercentage: '4.1234' }, 'percentage', undefined, '35.0000');
    expect(body.deltaPercentage).toBe('4.1234'); expect(body).not.toHaveProperty('deltaCrosses');
  });
  it('uses fixed units for the 100% boundary and excludes an edited entry old delta', () => {
    expect(() => entryPayload({ ...entryValues(), deltaPercentage: '0.0002' }, 'percentage', undefined, '99.9999')).toThrow('100%');
    expect(entryPayload({ ...entryValues(), deltaPercentage: '0.0001' }, 'percentage', undefined, '99.9999').deltaPercentage).toBe('0.0001');
    const percentageEntry = { ...entry, deltaPercentage: '5' };
    expect(entryPayload({ ...entryValues(percentageEntry), deltaPercentage: '4' }, 'percentage', percentageEntry, '100.0000').deltaPercentage).toBe('4');
  });
  it.each(['-1', '1.5', '2147483648'])('rejects invalid stitch quantity %s', deltaCrosses => { expect(() => entryPayload({ ...entryValues(), deltaCrosses }, 'stitches')).toThrow(); });
  it.each(['-1', '0.12345', '100.0001'])('rejects invalid percentage %s', deltaPercentage => { expect(() => entryPayload({ ...entryValues(), deltaPercentage }, 'percentage')).toThrow(); });
  it('rejects future and invalid calendar dates', () => { for (const reportDate of ['2999-01-01', '2025-02-30']) expect(() => entryPayload({ ...entryValues(), reportDate }, 'stitches')).toThrow('дату'); });
  it.each([['2020-01-09', false], ['2020-01-10', true], ['2020-01-12', true], ['2020-01-13', false], ['2020-01-15', true], ['2020-01-16', false]])('checks the active portion of %s', (date, allowed) => { expect(activeEntryDay(project, [...events].reverse(), date)).toBe(allowed); });
  it('does not claim validity without history', () => { expect(activeEntryDay(project, undefined, '2020-01-11')).toBeNull(); expect(activeEntryDay(project, [], '2020-01-11')).toBeNull(); });
  it('groups multiple records without merging them and orders calendar days newest first', () => { const groups = groupEntries([entry, { ...entry, id: '2' }, { ...entry, id: '3', reportDate: '2020-01-12' }]); expect(groups.map(([day, rows]) => [day, rows.length])).toEqual([['2020-01-12', 1], ['2020-01-11', 2]]); });
  it('formats huge time totals without precision loss', () => { expect(formatDuration('9007199254740993123')).toBe('150119987579016552 ч 3 мин'); expect(formatDuration(null)).toBe('Не указано'); expect(formatDuration(0)).toBe('0 ч 0 мин'); });
});
