export interface GalleryItem {
  id: string;
  authorId: string;
  authorUsername: string | null;
  reviewerUsername: string | null;
  codeWord: string | null;
  createdAt?: string;
  updatedAt?: string;
  submittedAt?: string;
  approvedAt: string;
  crosses: number;
  halfCrosses: number;
  backstitch: number;
  petits: number;
  beads: number;
  stitchesNormalized: number;
  startPhotoUrl: string;
  finishPhotoUrl: string;
  startThumbnailUrl?: string;
  finishThumbnailUrl?: string;
  sagaScreenshotUrl?: string;
}
export interface GalleryPage { data: GalleryItem[]; page: number; limit: number; total: number }
export interface GalleryFilter { page: number; authorId?: string }
export type GalleryPhotoType = 'start' | 'finish' | 'screenshot';
export const GALLERY_LIMIT = 12;
export const MAX_GALLERY_PAGE = 100000;
export const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
export const GALLERY_CACHE_SECONDS = 180;
export const GALLERY_FRESH_SECONDS = 60;
export function galleryPage(value: string | null): number {
  if (!value || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= MAX_GALLERY_PAGE ? page : 1;
}
function galleryParams(page: number, authorId?: string) {
  const params = new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  if (authorId) params.set('authorId', authorId);
  return params.size ? `?${params}` : '';
}
export function galleryPath(page = 1, authorId?: string) { return `/gallery${galleryParams(page, authorId)}`; }
export function publicReportPath(id: string, page = 1, authorId?: string) { return `/gallery/${encodeURIComponent(id)}${galleryParams(page, authorId)}`; }
export function retentionEnd(approvedAt: string) { return Date.parse(approvedAt) + RETENTION_MS; }
export function signedUrlExpiresAt(url: string): number | null {
  try {
    const params = new URL(url).searchParams;
    const date = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(params.get('X-Amz-Date') ?? '');
    const seconds = Number(params.get('X-Amz-Expires'));
    if (!date || !params.has('X-Amz-Expires') || !Number.isFinite(seconds) || seconds < 0) return null;
    const start = Date.parse(`${date[1]}-${date[2]}-${date[3]}T${date[4]}:${date[5]}:${date[6]}Z`);
    return Number.isFinite(start) ? start + seconds * 1000 : null;
  } catch { return null; }
}
export function photoUrl(report: GalleryItem, photo: GalleryPhotoType, thumbnails = false): string | undefined {
  if (photo === 'screenshot') return report.sagaScreenshotUrl;
  return thumbnails ? report[photo === 'start' ? 'startThumbnailUrl' : 'finishThumbnailUrl'] ?? report[photo === 'start' ? 'startPhotoUrl' : 'finishPhotoUrl'] : report[photo === 'start' ? 'startPhotoUrl' : 'finishPhotoUrl'];
}
export function galleryLinksExpired(data: GalleryPage | GalleryItem | undefined) {
  if (!data) return false;
  const reports = 'data' in data ? data.data : [data];
  return reports.some(report => retentionEnd(report.approvedAt) <= Date.now() || ('data' in data ? ['start', 'finish'] : ['start', 'finish', 'screenshot']).some(photo => {
    const url = photoUrl(report, photo as GalleryPhotoType, 'data' in data);
    const end = url ? signedUrlExpiresAt(url) : null;
    return end !== null && end <= Date.now() + 1000;
  }));
}
function publicUrl(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Invalid photo URL');
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid photo URL');
  return value;
}
function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw new Error('Invalid gallery response');
  return value;
}
export function publicGalleryItem(data: unknown): GalleryItem {
  if (!data || typeof data !== 'object') throw new Error('Invalid gallery response');
  const value = data as Record<string, unknown>;
  if (typeof value.id !== 'string' || !value.id || typeof value.authorId !== 'string' || !value.authorId || typeof value.approvedAt !== 'string' || !Number.isFinite(Date.parse(value.approvedAt))) throw new Error('Invalid gallery report');
  // Public DTO allowlist. UUIDs are retained only for navigation, never rendered as names.
  return {
    id: value.id, authorId: value.authorId, approvedAt: value.approvedAt,
    authorUsername: typeof value.authorUsername === 'string' ? value.authorUsername : null,
    reviewerUsername: typeof value.reviewerUsername === 'string' ? value.reviewerUsername : null,
    codeWord: typeof value.codeWord === 'string' ? value.codeWord : null,
    ...(typeof value.createdAt === 'string' ? { createdAt: value.createdAt } : {}),
    ...(typeof value.updatedAt === 'string' ? { updatedAt: value.updatedAt } : {}),
    ...(typeof value.submittedAt === 'string' ? { submittedAt: value.submittedAt } : {}),
    crosses: integer(value.crosses), halfCrosses: integer(value.halfCrosses), backstitch: integer(value.backstitch), petits: integer(value.petits), beads: integer(value.beads), stitchesNormalized: integer(value.stitchesNormalized),
    startPhotoUrl: publicUrl(value.startPhotoUrl), finishPhotoUrl: publicUrl(value.finishPhotoUrl),
    ...(value.startThumbnailUrl ? { startThumbnailUrl: publicUrl(value.startThumbnailUrl) } : {}),
    ...(value.finishThumbnailUrl ? { finishThumbnailUrl: publicUrl(value.finishThumbnailUrl) } : {}),
    ...(value.sagaScreenshotUrl ? { sagaScreenshotUrl: publicUrl(value.sagaScreenshotUrl) } : {}),
  };
}
export function publicGalleryPage(data: unknown): GalleryPage {
  if (!data || typeof data !== 'object') throw new Error('Invalid gallery response');
  const value = data as Record<string, unknown>;
  if (!Array.isArray(value.data)) throw new Error('Invalid gallery page');
  return { data: value.data.map(publicGalleryItem), page: integer(value.page, 1, MAX_GALLERY_PAGE), limit: integer(value.limit, 1, 50), total: integer(value.total) };
}
export function galleryErrorStatus(error: unknown): unknown { return error && typeof error === 'object' && 'status' in error ? error.status : undefined; }
export function galleryError(error: unknown) {
  const status = galleryErrorStatus(error);
  if (status === 503) return 'Все отчёты временно недоступны. Попробуйте позже.';
  if (status === 404) return 'Отчёт больше недоступен. Возможно, срок хранения фотографий истёк.';
  if (status === 400) return 'Не удалось открыть отчёты. Проверьте параметры фильтра.';
  if (status === 429) return 'Слишком много запросов. Подождите немного и повторите.';
  if (status === 0 || status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') return 'Не удалось связаться с сервером. Проверьте соединение и повторите.';
  return 'Не удалось загрузить отчёты. Попробуйте ещё раз.';
}
