import { embroideryError } from './model';
export type CoverType = 'manufacturer' | 'personal';
export interface Photo {
  id: string; type: CoverType | 'process'; mimeType: string; sizeBytes: number; width: number; height: number;
  thumbnailWidth?: number; thumbnailHeight?: number; uploadedAt: string; createdAt: string; updatedAt: string;
  url: string; thumbnailUrl: string; expiresIn: number;
}
export interface SignedPhoto extends Photo { expiresAt: number }
export const coverTypeLabels: Record<CoverType, string> = { manufacturer: 'Обложка производителя', personal: 'Моя вышивка' };
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';
export function validatePhoto(file: File): string | null {
  if (/\.(heic|heif)$/i.test(file.name) || /heic|heif/i.test(file.type)) return 'HEIC и HEIF не поддерживаются. Выберите JPEG, PNG или WebP.';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Выберите изображение JPEG, PNG или WebP.';
  if (file.size > PHOTO_MAX_BYTES) return 'Максимальный размер фотографии — 5 МБ.';
  if (file.size === 0) return 'Выбранный файл пуст.';
  return null;
}
export function signPhoto(photo: Photo, receivedAt = Date.now()): SignedPhoto {
  return { ...photo, expiresAt: receivedAt + Math.max(0, Math.min(photo.expiresIn, 300) * 1000 - 5000) };
}
export function isPhotoExpired(photo: SignedPhoto, now = Date.now()) { return !Number.isFinite(photo.expiresAt) || now >= photo.expiresAt; }
export function oldestPhoto(photos: readonly SignedPhoto[]): SignedPhoto | undefined {
  if (photos.length < 3 || photos.some(photo => !Number.isFinite(Date.parse(photo.uploadedAt)))) return;
  const first = [...photos].sort((a, b) => Date.parse(a.uploadedAt) - Date.parse(b.uploadedAt));
  return first[0].uploadedAt !== first[1].uploadedAt && Date.parse(first[0].uploadedAt) !== Date.parse(first[1].uploadedAt) ? first[0] : undefined;
}
export function photoError(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  if (status === 413) return 'Максимальный размер фотографии — 5 МБ.';
  if (status === 415 || status === 400 || status === 422) return 'Изображение не принято. Выберите корректный JPEG, PNG или WebP размером до 5 МБ; анимированные и повреждённые файлы не поддерживаются.';
  if (status === 409) return 'Фотографии изменились или срок загрузки истёк. Обновите фотографии и повторите действие.';
  return embroideryError(error);
}
