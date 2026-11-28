import type { ReportDetail } from './types';

export const stitchFields = [
  { name: 'crosses', label: 'Крестики' },
  { name: 'halfCrosses', label: 'Полукрестики' },
  { name: 'petits', label: 'Петит' },
  { name: 'beads', label: 'Бисер' },
  { name: 'backstitch', label: 'Бэкстич и шовчики' },
] as const;
export type StitchField = typeof stitchFields[number]['name'];
export type ReportContent = Record<StitchField, number> & { userComment: string };
export type ReportForm = Record<StitchField, string> & { userComment: string };
export type PhotoType = 'start' | 'finish' | 'screenshot';
export interface PhotoState { uploaded: boolean; busy: boolean; unsaved: boolean }
export const emptyPhoto: PhotoState = { uploaded: false, busy: false, unsaved: false };

export function initialForm(report: ReportDetail): ReportForm {
  return {
    crosses: String(report.crosses ?? 0), halfCrosses: String(report.halfCrosses ?? 0),
    petits: String(report.petits ?? 0), beads: String(report.beads ?? 0),
    backstitch: String(report.backstitch ?? 0), userComment: report.userComment ?? '',
  };
}
export function normalizeStitches(values: Record<StitchField, number>) {
  return Math.ceil(values.crosses + (values.halfCrosses + values.backstitch) / 2 + (values.petits + values.beads) / 1.5);
}
export function parseContent(form: ReportForm): ReportContent | null {
  const result = { userComment: form.userComment } as ReportContent;
  for (const { name } of stitchFields) {
    const raw = form[name];
    if (raw !== '' && !/^\d+$/.test(raw)) return null;
    const value = raw === '' ? 0 : Number(raw);
    if (!Number.isSafeInteger(value) || value < 0) return null;
    result[name] = value;
  }
  return Number.isSafeInteger(normalizeStitches(result)) ? result : null;
}
export function validatePhoto(file: File): string | null {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Формат фотографии не поддерживается. Выберите изображение JPG, PNG или WebP.';
  if (file.size === 0) return 'Выбран пустой файл.';
  if (file.size > 5 * 1024 * 1024) return 'Максимальный размер фотографии — 5 МБ.';
  return null;
}
export function photosExpired(report: Pick<ReportDetail, 'status' | 'approvedAt'>, now = Date.now()) {
  if (report.status !== 'approved' || !report.approvedAt) return false;
  const approved = Date.parse(report.approvedAt);
  return Number.isFinite(approved) && now >= approved + 7 * 24 * 60 * 60 * 1000;
}
export function mutationError(error: unknown, purpose: 'save' | 'submit' | 'photo' | 'create') {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  if (status === 401) return 'Сессия завершена. Войдите снова.';
  if (status === 403) return 'Сервер отклонил действие. Проверьте доступ и требования к отчёту.';
  if (status === 409) return purpose === 'create' ? 'Черновик уже существует. Обновите список, чтобы открыть его.' : 'Статус отчёта изменился. Обновите страницу перед продолжением.';
  if (status === 413) return purpose === 'photo' ? 'Фотография превышает допустимый размер на сервере.' : 'Данные отчёта слишком велики. Сократите комментарий.';
  if (status === 415) return 'Сервер принимает только JPEG, PNG и WebP.';
  if (status === 400) return 'Сервер не принял данные. Проверьте значения и выбранный файл.';
  if (status === 429) return 'Слишком много запросов. Подождите немного и повторите.';
  return purpose === 'photo' ? 'Не удалось загрузить фотографию. Проверьте соединение и повторите.' : purpose === 'submit' ? 'Не удалось отправить отчёт. Проверьте его статус и попробуйте снова.' : purpose === 'create' ? 'Не удалось получить кодовое слово. Проверьте список отчётов перед повторной попыткой.' : 'Не удалось сохранить изменения. Проверьте соединение и повторите.';
}
