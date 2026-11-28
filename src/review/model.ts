export interface ReviewReport {
  id: string;
  codeWord: string;
  reviewAssignmentId: string;
  reviewExpiresAt: string;
  stitchesNormalized: number;
  crosses: number;
  halfCrosses: number;
  petits: number;
  beads: number;
  backstitch: number;
  userComment: string | null;
  createdAt?: string | null;
  submittedAt?: string | null;
}
export type ReviewAction = 'approve' | 'reject' | 'skip';
export interface ReviewDecision {
  id: string;
  reviewAssignmentId: string;
  action: ReviewAction;
  reviewerComment?: string;
}

// Explicit projection of the dedicated queue DTO. No author/reviewer identity or storage keys.
export function anonymousReview(data: unknown): ReviewReport {
  if (!data || typeof data !== 'object') throw new Error('Invalid review response');
  const value = data as Record<string, unknown>;
  for (const key of ['id', 'codeWord', 'reviewAssignmentId', 'reviewExpiresAt']) {
    if (typeof value[key] !== 'string' || !value[key]) throw new Error('Invalid review assignment');
  }
  if (value.status !== 'inReview' || !Number.isFinite(Date.parse(value.reviewExpiresAt as string))) throw new Error('Invalid review assignment');
  return {
    id: value.id as string, codeWord: value.codeWord as string,
    reviewAssignmentId: value.reviewAssignmentId as string, reviewExpiresAt: value.reviewExpiresAt as string,
    stitchesNormalized: Number(value.stitchesNormalized), crosses: Number(value.crosses ?? 0),
    halfCrosses: Number(value.halfCrosses ?? 0), petits: Number(value.petits ?? 0),
    beads: Number(value.beads ?? 0), backstitch: Number(value.backstitch ?? 0),
    ...(typeof value.createdAt === 'string' ? { createdAt: value.createdAt } : {}),
    ...(typeof value.submittedAt === 'string' ? { submittedAt: value.submittedAt } : {}),
    userComment: typeof value.userComment === 'string' ? value.userComment : null,
  };
}
export function secondsRemaining(expiresAt: string, now = Date.now()) {
  const remaining = Date.parse(expiresAt) - now;
  return Number.isFinite(remaining) ? Math.max(0, Math.ceil(remaining / 1000)) : 0;
}
export function timerText(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
export function errorStatus(error: unknown): unknown {
  return error && typeof error === 'object' && 'status' in error ? error.status : undefined;
}
export function ambiguousDecision(error: unknown) {
  const status = errorStatus(error);
  return status === 0 || typeof status !== 'number' || status >= 500;
}
export function reviewError(error: unknown) {
  const status = errorStatus(error);
  if (status === 401) return 'Сессия завершена. Войдите снова.';
  if (status === 403) return 'Нет доступа к проверке. Обновите состояние назначения.';
  if (status === 400) return 'Сервер не принял решение. Проверьте комментарий и обновите назначение при необходимости.';
  if (status === 413) return 'Комментарий слишком большой для сервера. Сократите его.';
  if (status === 429) return 'Слишком много запросов. Подождите немного и повторите.';
  return 'Не удалось получить состояние проверки. Проверьте соединение и повторите.';
}
