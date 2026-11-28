import type { ReportDetail, ReportStatus, ReportSummary } from './types';

const statuses: Record<ReportStatus, { label: string; action: string; editable: boolean }> = {
  draft: { label: 'Черновик', action: 'Продолжить отчёт', editable: true },
  pending: { label: 'Ожидает проверки', action: 'Посмотреть отчёт', editable: false },
  inReview: { label: 'На проверке', action: 'Посмотреть отчёт', editable: false },
  approved: { label: 'Подтверждён', action: 'Посмотреть отчёт', editable: false },
  rejected: { label: 'Отклонён', action: 'Исправить отчёт', editable: true },
};

export function reportPresentation(status: ReportStatus) {
  return statuses[status] ?? { label: 'Неизвестный статус', action: 'Посмотреть отчёт', editable: false };
}

export function summarizeReports(reports: ReportSummary[]) {
  return {
    draft: reports.find(report => report.status === 'draft'),
    waiting: reports.filter(report => report.status === 'pending' || report.status === 'inReview').length,
  };
}

export function reportPath(id: string) { return `/reports/${encodeURIComponent(id)}`; }

export function ownerReport(data: ReportDetail): ReportDetail {
  return {
    id: data.id, status: data.status, codeWord: data.codeWord,
    stitchesNormalized: data.stitchesNormalized, createdAt: data.createdAt, submittedAt: data.submittedAt ?? null,
    approvedAt: data.approvedAt ?? null, userComment: data.userComment ?? null,
    reviewerComment: data.reviewerComment ?? null,
    crosses: data.crosses, halfCrosses: data.halfCrosses, backstitch: data.backstitch,
    petits: data.petits, beads: data.beads,
    startPhotoKey: data.startPhotoKey, finishPhotoKey: data.finishPhotoKey, screenshotPhotoKey: data.screenshotPhotoKey,
  };
}

export function reportError(error: unknown) {
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  if (status === 404) return 'Отчёт не найден или недоступен для просмотра.';
  if (status === 403) return 'У вас нет доступа к этому отчёту.';
  if (status === 401) return 'Сессия завершена. Войдите снова.';
  if (status === 429) return 'Слишком много запросов. Подождите немного и повторите.';
  if (status === 0 || status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') return 'Не удалось связаться с сервером. Проверьте соединение и повторите.';
  return 'Не удалось загрузить данные. Попробуйте ещё раз.';
}
