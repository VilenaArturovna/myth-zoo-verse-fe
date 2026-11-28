import { authError } from '@/auth/errors';
import { safeApiMessage } from '@/app/apiErrors';

export const statuses = ['inProgress', 'planned', 'paused', 'abandoned', 'completed'] as const;
export type Status = typeof statuses[number];
export const statusLabels: Record<Status, string> = { inProgress: 'В процессе', planned: 'Запланированные', paused: 'Приостановленные', abandoned: 'Прекращённые', completed: 'Завершённые' };
export const statusNames: Record<Status, string> = { inProgress: 'В процессе', planned: 'Запланирован', paused: 'Приостановлен', abandoned: 'Прекращён', completed: 'Завершён' };
export const stitchKinds = ['Crosses', 'HalfCrosses', 'Petits', 'Beads', 'Backstitch'] as const;
export const stitchLabels = ['Крестики', 'Полукрестики', 'Петиты', 'Бисер', 'Бэкстич'];
export const textFields = [
  ['article', 'Артикул'], ['technique', 'Техника вышивания'], ['fabricType', 'Тип основы'], ['fabricColor', 'Цвет основы'], ['threadManufacturer', 'Производитель ниток'],
] as const;
export const integerFields = [['chartWidth', 'Ширина схемы в клетках'], ['chartHeight', 'Высота схемы в клетках'], ['colorCount', 'Количество цветов']] as const;
export const decimalFields = [['finishedWidthCm', 'Ширина работы, см'], ['finishedHeightCm', 'Высота работы, см'], ['fabricCount', 'Каунт']] as const;
export interface Designer { id: string; name: string }
export interface Project {
  id: string; title: string; status: Status; trackingMode: 'stitches' | 'percentage'; visibility: 'public' | 'private';
  designer: Designer | null; designerId?: string | null; article?: string | null; technique?: string | null;
  description?: string | null; notes?: string | null; chartWidth?: number | null; chartHeight?: number | null;
  finishedWidthCm?: string | null; finishedHeightCm?: string | null; fabricType?: string | null; fabricCount?: string | null;
  fabricColor?: string | null; colorCount?: number | null; threadManufacturer?: string | null; patternType?: 'electronic' | 'paper' | null;
  completedAt: string | null; startedAt?: string | null; createdAt: string; updatedAt: string;
  isPinned: boolean; pinnedPosition: number | null; progressPercentage: number | null;
  cover: { id: string; type: string; width: number; height: number; mimeType: string; uploadedAt: string } | null;
  totalCrosses?: number | null; totalHalfCrosses?: number | null; totalPetits?: number | null; totalBeads?: number | null; totalBackstitch?: number | null;
  initialCrosses?: number; initialHalfCrosses?: number; initialPetits?: number; initialBeads?: number; initialBackstitch?: number;
  initialPercentage?: string; initialMinutes?: number;
}
export interface Page<T> { data: T[]; total: number; page: number; limit: number }
// Calculated fields belong to GET /projects/my; detail and mutation DTOs do not include them.
export interface ProjectListItem extends Project {
  coverThumbnailUrl: string | null;
  progressPercent: number | null;
  completedNormalizedStitches: string | null;
  lastEntryDate: string | null;
}
export interface ProjectSummary {
  counts: Record<Status, number>;
  freeLimits: Record<Status, number | null>;
  hasPremium: boolean;
}
const exactIntegerFormat = new Intl.NumberFormat('ru-RU');
export function formatNormalizedStitches(value: string | null | undefined): string | null {
  return typeof value === 'string' && /^\d+$/.test(value) ? exactIntegerFormat.format(BigInt(value)) : null;
}
export function formatEntryDate(value: string | null | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-');
  return `${day}.${month}.${year}`;
}
export type Sort = 'lastActivity' | 'createdAt' | 'title' | 'completedAt';
export interface ListParams { status: Status; page: number; limit: number; q?: string; sort?: Sort; direction?: 'asc' | 'desc' }
export interface CreateProject {
  title: string; status: Status; trackingMode: 'stitches' | 'percentage'; visibility: 'public' | 'private'; timeZone: string;
  designerId?: string; article?: string; technique?: string; patternType?: 'electronic' | 'paper';
  fabricType?: string; fabricColor?: string; threadManufacturer?: string; description?: string; notes?: string;
  chartWidth?: number; chartHeight?: number; colorCount?: number; finishedWidthCm?: string; finishedHeightCm?: string; fabricCount?: string;
  totalCrosses?: number; totalHalfCrosses?: number; totalPetits?: number; totalBeads?: number; totalBackstitch?: number;
  initialCrosses?: number; initialHalfCrosses?: number; initialPetits?: number; initialBeads?: number; initialBackstitch?: number;
  initialPercentage?: string; initialMinutes?: number; completedAt?: string;
}
export type FormValues = Record<string, string>;
export const defaults: FormValues = { title: '', status: 'planned', trackingMode: 'stitches', visibility: 'public', datePrecision: 'day' };
export function defaultSort(status: Status): Sort { return status === 'completed' ? 'completedAt' : status === 'inProgress' ? 'lastActivity' : 'createdAt'; }
const integer = /^\d+$/;
const decimal = /^\d{1,5}(\.\d{1,4})?$/;
export function createPayload(values: FormValues, designer?: Designer | null): CreateProject {
  if (!values.title?.trim()) throw new Error('Укажите название вышивки.');
  const result: CreateProject = {
    title: values.title.trim(), status: values.status as Status, trackingMode: values.trackingMode as CreateProject['trackingMode'],
    visibility: values.visibility as CreateProject['visibility'], timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...(designer ? { designerId: designer.id } : {}),
  };
  const fields: Record<string, string | number> = {};
  for (const key of [...textFields.map(([key]) => key), 'description', 'notes', 'patternType']) if (values[key]?.trim()) fields[key] = values[key].trim();
  const numeric = (key: string) => {
    const value = values[key];
    if (!value) return;
    if (!integer.test(value) || Number(value) > 2147483647) throw new Error('Количество должно быть целым числом от 0 до 2147483647.');
    fields[key] = Number(value);
  };
  integerFields.forEach(([key]) => numeric(key));
  decimalFields.forEach(([key]) => {
    if (values[key]) {
      if (!decimal.test(values[key])) throw new Error('Размеры и каунт: до 5 цифр и до 4 знаков после точки.');
      fields[key] = values[key];
    }
  });
  if (result.trackingMode === 'stitches') stitchKinds.forEach(kind => numeric(`total${kind}`));
  // A planned project cannot contain initial progress, even when hidden inputs retain edits.
  if (result.status !== 'planned') {
    if (result.trackingMode === 'stitches') stitchKinds.forEach(kind => numeric(`initial${kind}`));
    else if (values.initialPercentage) {
      if (!/^(?:100(?:\.0{1,4})?|\d{1,2}(?:\.\d{1,4})?)$/.test(values.initialPercentage)) throw new Error('Готовность: от 0 до 100%, до 4 знаков после точки.');
      fields.initialPercentage = values.initialPercentage;
    }
    for (const key of ['hours', 'minutes']) if (values[key] && (!integer.test(values[key]) || Number(values[key]) > 2147483647)) throw new Error('Укажите целое неотрицательное время.');
    if (Number(values.minutes || 0) > 59) throw new Error('Минуты: от 0 до 59.');
    if (values.hours || values.minutes) {
      const total = Number(values.hours || 0) * 60 + Number(values.minutes || 0);
      if (total > 2147483647) throw new Error('Слишком большое начальное время.');
      fields.initialMinutes = total;
    }
  }
  if (result.status === 'completed' && values.completedAt) {
    const value = values.completedAt;
    const pattern = values.datePrecision === 'year' ? /^\d{4}$/ : values.datePrecision === 'month' ? /^\d{4}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}$/;
    const full = value + (value.length === 4 ? '-01-01' : value.length === 7 ? '-01' : '');
    const date = new Date(`${full}T00:00:00Z`);
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: result.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    if (!pattern.test(value) || !Number(value.slice(0, 4)) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== full || value > today.slice(0, value.length)) throw new Error('Укажите корректную дату завершения, не позднее сегодняшней.');
    fields.completedAt = value;
  }
  return { ...result, ...fields };
}
export function embroideryError(error: unknown): string {
  const value = error as { status?: number; code?: string; message?: string } | null;
  const message = safeApiMessage(value?.status ?? 0, value);
  if (message) return message;
  if (value?.code === 'EMBROIDERY_PERCENTAGE_LIMIT_EXCEEDED') return 'Суммарная готовность с учётом начального прогресса не может превышать 100%';
  if (value?.code === 'EMBROIDERY_STATUS_LIMIT_REACHED') return 'Достигнут лимит проектов в выбранном статусе. Выберите другой статус или проверьте доступ к премиуму.';
  if (value?.status === 409) return 'Данные изменились или достигнут лимит проектов. Обновите список и повторите.';
  if (value?.status === 404) return 'Вышивка не найдена или больше недоступна.';
  if (value?.status === 403) return 'Нет доступа к этой вышивке. Управлять проектом может только его владелец.';
  if (value?.status === 400 || value?.status === 422) return 'Проверьте поля формы, начальный прогресс и дату завершения.';
  return authError(error);
}
