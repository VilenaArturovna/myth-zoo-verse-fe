import { describe, expect, it } from 'vitest';
import { calendarToday, editPayload, editValues, formatCompletionDate, transitions, validateDate } from './lifecycle';
import type { Project } from './model';

const project: Project = { id: 'p', title: 'Лес', status: 'inProgress', designer: null, trackingMode: 'stitches', visibility: 'private', completedAt: null, createdAt: '', updatedAt: '', cover: null, isPinned: false, pinnedPosition: null, progressPercentage: null, totalCrosses: null, totalBeads: 0, initialCrosses: 12, initialMinutes: 125, fabricCount: '18.2500', description: 'Описание' };
describe('project editing and calendar contracts', () => {
  it('does not include untouched fields, including null plans, exact decimals and initial progress', () => {
    expect(editValues(project)).toMatchObject({ totalCrosses: '', totalBeads: '0', fabricCount: '18.2500', initialCrosses: '12', hours: '2', minutes: '5' });
    expect(editPayload(project, { ...editValues(project), title: 'Другой лес' }, null)).toEqual({ title: 'Другой лес' });
  });
  it('distinguishes clearing a field from entering zero', () => {
    expect(editPayload(project, { ...editValues(project), totalCrosses: '0', totalBeads: '', description: '', fabricCount: '' }, null)).toEqual({ totalCrosses: 0, totalBeads: null, description: null, fabricCount: null });
  });
  it('clears a designer only when explicitly removed', () => {
    const designed = { ...project, designer: { id: 'd', name: 'Автор' } };
    expect(editPayload(designed, editValues(designed), designed.designer)).toEqual({});
    expect(editPayload(designed, editValues(designed), null)).toEqual({ designerId: null });
  });
  it('edits initial progress without a status or tracking mode change', () => {
    expect(editPayload(project, { ...editValues(project), initialCrosses: '', hours: '0', minutes: '0' }, null)).toEqual({ initialCrosses: 0, initialMinutes: 0 });
  });
  it.each(['planned', 'completed'] as const)('does not send initial progress for %s projects', status => {
    const current = { ...project, status, initialCrosses: 0, initialMinutes: 0 };
    expect(editPayload(current, { ...editValues(current), title: 'Новое имя', initialCrosses: '5' }, null)).toEqual({ title: 'Новое имя' });
  });
  it('edits exact percentages without sending stitch fields', () => {
    const current = { ...project, trackingMode: 'percentage' as const, initialPercentage: '12.3456' };
    expect(editPayload(current, { ...editValues(current), initialPercentage: '23.4567' }, null)).toEqual({ initialPercentage: '23.4567' });
  });
  it('uses the supplied local calendar day across both sides of midnight UTC', () => {
    expect(calendarToday('Asia/Omsk', new Date('2026-11-27T20:30:00Z'))).toBe('2026-11-28');
    expect(calendarToday('America/Los_Angeles', new Date('2026-11-28T02:30:00Z'))).toBe('2026-11-27');
  });
  it.each([['2012', '2012'], ['2012-07', '07.2012'], ['2012-07-09', '09.07.2012'], [null, 'Дата не указана']])('preserves completion date precision %s', (date, display) => { expect(formatCompletionDate(date)).toBe(display); });
  it('accepts past dates and rejects future or invalid dates', () => {
    expect(validateDate('2010-01-02')).toBe('2010-01-02');
    expect(() => validateDate('2999-01-01')).toThrow('дату');
    expect(() => validateDate('2025-02-30')).toThrow('дату');
    expect(validateDate('', 'year', true)).toBeNull(); expect(validateDate('2010', 'year')).toBe('2010');
  });
  it('allows no transition from completed or direct planned-to-completed', () => { expect(transitions.completed).toEqual([]); expect(transitions.planned).toEqual(['inProgress']); });
});
