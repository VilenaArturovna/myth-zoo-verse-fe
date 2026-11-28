import { calendarToday, userTimeZone, validateDate, type StatusEvent } from './lifecycle';
import { stitchKinds, type Project } from './model';

export interface Entry {
  id: string; reportDate: string; minutes: number | null; createdAt: string; updatedAt: string;
  deltaCrosses?: number; deltaHalfCrosses?: number; deltaPetits?: number; deltaBeads?: number; deltaBackstitch?: number; deltaPercentage?: string;
}
export interface EntryInput {
  reportDate?: string; minutes?: number | null; timeZone: string;
  deltaCrosses?: number; deltaHalfCrosses?: number; deltaPetits?: number; deltaBeads?: number; deltaBackstitch?: number; deltaPercentage?: string;
}
export type EntryValues = Record<string, string>;
export function entryValues(entry?: Entry): EntryValues {
  return { reportDate: entry?.reportDate ?? calendarToday(), ...Object.fromEntries(stitchKinds.map(kind => [`delta${kind}`, String(entry?.[`delta${kind}`] ?? '')])), deltaPercentage: entry?.deltaPercentage ?? '', hours: entry?.minutes == null ? '' : String(Math.floor(entry.minutes / 60)), minutes: entry?.minutes == null ? '' : String(entry.minutes % 60) };
}
export function activeEntryDay(project: Project, events: readonly StatusEvent[] | undefined, day: string): boolean | null {
  if (!events?.length) return null;
  if (!project.startedAt || day < project.startedAt || (project.completedAt && day > project.completedAt)) return false;
  let state = 'planned'; let active = false;
  for (const event of [...events].sort((a, b) => a.sequence - b.sequence)) {
    if (!event.effectiveDate) continue;
    if (event.effectiveDate < day) state = event.newStatus;
    else if (event.effectiveDate === day) { if (state === 'inProgress' || event.newStatus === 'inProgress') active = true; state = event.newStatus; }
    else break;
  }
  return active || state === 'inProgress';
}
export function percentageUnits(value: string): bigint {
  if (!/^\d{1,5}(\.\d{1,4})?$/.test(value)) throw new Error('Укажите неотрицательный прирост с точностью до 4 знаков после точки.');
  const [whole, fraction = ''] = value.split('.'); return BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'));
}
export function entryPayload(values: EntryValues, mode: Project['trackingMode'], entry?: Entry, currentPercentage?: string | null): EntryInput {
  validateDate(values.reportDate);
  const result: EntryInput = { timeZone: userTimeZone() };
  if (!entry || values.reportDate !== entry.reportDate) result.reportDate = values.reportDate;
  function integer(value: string) {
    if (!/^\d*$/.test(value) || Number(value || 0) > 2147483647) throw new Error('Количество и время должны быть целыми неотрицательными числами до 2147483647.');
    return Number(value || 0);
  }
  if (mode === 'stitches') {
    for (const kind of stitchKinds) {
      const key = `delta${kind}` as const; const count = integer(values[key] || '');
      if (!entry || count !== (entry[key] ?? 0)) result[key] = count;
    }
  } else {
    const value = values.deltaPercentage || '0'; const delta = percentageUnits(value);
    if (delta > 1000000n) throw new Error('Прирост готовности не может превышать 100%.');
    if (currentPercentage != null && percentageUnits(currentPercentage) - percentageUnits(entry?.deltaPercentage ?? '0') + delta > 1000000n) throw new Error('Суммарная готовность не может превышать 100%.');
    if (!entry || delta !== percentageUnits(entry.deltaPercentage ?? '0')) result.deltaPercentage = value;
  }
  const duration = !values.hours && !values.minutes ? null : integer(values.hours) * 60 + integer(values.minutes);
  if (integer(values.minutes) > 59 || (duration !== null && duration > 2147483647)) throw new Error('Минуты: от 0 до 59. Проверьте общее время записи.');
  if (!entry || duration !== entry.minutes) result.minutes = duration;
  return result;
}
export function groupEntries(entries: readonly Entry[]) {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) { const group = groups.get(entry.reportDate) ?? []; group.push(entry); groups.set(entry.reportDate, group); }
  return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a));
}
export function formatDuration(value: string | number | null | undefined) {
  if (value == null) return 'Не указано';
  const minutes = BigInt(value); return `${minutes / 60n} ч ${minutes % 60n} мин`;
}
export function formatDecimal(value: string | null | undefined) { return value == null ? 'Нет данных' : value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '').replace('.', ','); }
