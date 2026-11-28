import { createPayload, defaults, embroideryError, formatEntryDate, stitchKinds, textFields, integerFields, decimalFields, type Designer, type FormValues, type Project, type Status } from './model';
import { safeApiMessage } from '@/app/apiErrors';

export interface StatusEvent {
  id: string;
  projectId: string;
  sequence: number;
  previousStatus: Status | null;
  newStatus: Status;
  effectiveDate: string | null;
}
export interface ProgressResponse {
  asOf: string;
  timeZone: string;
  progress: {
    trackingMode: 'stitches' | 'percentage';
    percentage: string | null;
    normalizedCompleted: string | null;
    normalizedPlanned: string | null;
    remainingNormalized?: string | null;
    completedStitches?: Record<string, string> | null;
    entryCount?: string;
    time?: { recordedMinutes: string; initialMinutes: string; diaryMinutes: string; entriesWithoutTime: string; entriesWithZeroTime: string; allEntriesHaveTime: boolean | null };
    hourlySpeed?: { rate: { value: string; numerator: string; denominator: string } | null; reason: string | null };
  };
}
export interface StatusDate { effectiveDate: string; timeZone: string }
export type TransitionTarget = 'inProgress' | 'paused' | 'abandoned';
export type PatchProject = Partial<Pick<Project,
  'title' | 'designerId' | 'article' | 'technique' | 'description' | 'notes' | 'visibility' | 'patternType' |
  'chartWidth' | 'chartHeight' | 'colorCount' | 'fabricType' | 'fabricColor' | 'fabricCount' |
  'finishedWidthCm' | 'finishedHeightCm' | 'threadManufacturer' |
  'totalCrosses' | 'totalHalfCrosses' | 'totalPetits' | 'totalBeads' | 'totalBackstitch' |
  'initialCrosses' | 'initialHalfCrosses' | 'initialPetits' | 'initialBeads' | 'initialBackstitch' |
  'initialPercentage' | 'initialMinutes' | 'completedAt'
>> & { timeZone?: string };
export const transitions: Record<Status, readonly (TransitionTarget | 'completed')[]> = {
  planned: ['inProgress'], inProgress: ['paused', 'abandoned', 'completed'],
  paused: ['inProgress', 'abandoned', 'completed'], abandoned: ['inProgress', 'paused', 'completed'], completed: [],
};
export function actionLabel(from: Status, to: Status) {
  return to === 'completed' ? 'Завершить вышивку' : to === 'paused' ? 'Приостановить' : to === 'abandoned' ? 'Прекратить' : from === 'planned' ? 'Начать вышивку' : 'Возобновить';
}
export const userTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export function calendarToday(timeZone = userTimeZone(), now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function validateDate(value: string, precision: 'day' | 'month' | 'year' = 'day', optional = false): string | null {
  if (!value && optional) return null;
  const pattern = precision === 'year' ? /^\d{4}$/ : precision === 'month' ? /^\d{4}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}$/;
  const full = value + (precision === 'year' ? '-01-01' : precision === 'month' ? '-01' : '');
  const date = new Date(`${full}T00:00:00Z`);
  if (!pattern.test(value) || !Number(value.slice(0, 4)) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== full || value > calendarToday().slice(0, value.length)) throw new Error('Укажите корректную дату, не позднее сегодняшней.');
  return value;
}
export function formatCompletionDate(value: string | null | undefined) {
  if (!value) return 'Дата не указана';
  if (/^\d{4}$/.test(value)) return value;
  if (/^\d{4}-\d{2}$/.test(value)) { const [year, month] = value.split('-'); return `${month}.${year}`; }
  return formatEntryDate(value) ?? 'Дата не указана';
}
export function historyError(error: unknown) {
  const value = error as { status?: number; code?: string } | null;
  const message = safeApiMessage(value?.status ?? 0, value);
  if (message) return message;
  if (value?.code === 'EMBROIDERY_STATUS_LIMIT_REACHED') return embroideryError(error);
  if (value?.status === 400 || value?.status === 409 || value?.status === 422) return 'Сервер отклонил изменение. Проверьте хронологию переходов и даты дневниковых записей: запись не должна оказаться вне периода работы. Обновите историю, если её изменили в другой вкладке.';
  return embroideryError(error);
}
const editableFields = ['title', ...textFields.map(([key]) => key), ...integerFields.map(([key]) => key), ...decimalFields.map(([key]) => key), 'description', 'notes', 'patternType', 'visibility', ...stitchKinds.map(kind => `total${kind}`)] as const;
export function editValues(project: Project): FormValues {
  const result: FormValues = { ...defaults, status: project.status, trackingMode: project.trackingMode };
  for (const key of editableFields) result[key] = String(project[key as keyof Project] ?? '');
  for (const kind of stitchKinds) result[`initial${kind}`] = String(project[`initial${kind}`] ?? 0);
  result.initialPercentage = project.initialPercentage ?? '0';
  result.hours = String(Math.floor((project.initialMinutes ?? 0) / 60));
  result.minutes = String((project.initialMinutes ?? 0) % 60);
  return result;
}
export function editPayload(project: Project, values: FormValues, designer: Designer | null): PatchProject {
  const initial = editValues(project);
  const parsed = createPayload(values, designer);
  const patch: Record<string, string | number | null> = {};
  // Send only explicit edits. An untouched NULL and an explicit zero are distinct.
  for (const key of editableFields) {
    if (values[key] === initial[key]) continue;
    if (key.startsWith('total') && project.trackingMode !== 'stitches') continue;
    const parsedValue = parsed[key as keyof typeof parsed];
    patch[key] = parsedValue ?? null;
  }
  if ((project.designer?.id ?? project.designerId ?? null) !== (designer?.id ?? null)) patch.designerId = designer?.id ?? null;
  if (!['planned', 'completed'].includes(project.status)) {
    const keys = project.trackingMode === 'stitches' ? stitchKinds.map(kind => `initial${kind}`) : ['initialPercentage'];
    for (const key of keys) if (values[key] !== initial[key]) patch[key] = parsed[key as keyof typeof parsed] ?? (key === 'initialPercentage' ? '0' : 0);
    if (values.hours !== initial.hours || values.minutes !== initial.minutes) patch.initialMinutes = parsed.initialMinutes ?? 0;
  }
  return patch as PatchProject;
}
