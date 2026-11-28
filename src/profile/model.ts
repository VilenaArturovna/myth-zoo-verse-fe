export interface ProfileNames { firstName: string; username: string }
const letter = '(?=\\p{L})[\\p{Script=Latin}\\p{Script=Cyrillic}]';
const firstNamePattern = new RegExp(`^(?=.*${letter})(?:${letter}|[ -]){1,50}$`, 'u');
const usernamePattern = new RegExp(`^(?:${letter}|[0-9_-]){3,30}$`, 'u');
export function validateNames(values: ProfileNames) {
  const firstName = values.firstName.trim().normalize('NFC');
  const username = values.username.normalize('NFC');
  return {
    values: { firstName, username },
    errors: {
      firstName: firstNamePattern.test(firstName) ? '' : 'Имя: 1–50 букв, пробелов или дефисов.',
      username: usernamePattern.test(username) ? '' : 'Никнейм: 3–30 букв кириллицы или латиницы, цифр, _ или -, без пробелов.',
    },
  };
}
export function usernameTaken(error: unknown, editing = false) {
  if (!error || typeof error !== 'object') return false;
  const value = error as { status?: unknown; code?: string };
  return value.status === 409 && (editing || value.code === 'USERNAME_TAKEN');
}
export const AVATAR_FORMAT_ERROR = 'Формат фотографии не поддерживается. Выберите изображение JPG, PNG или WebP.';
export const AVATAR_SIZE_ERROR = 'Максимальный размер фотографии — 10 МБ.';
export function avatarValidation(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return AVATAR_FORMAT_ERROR;
  if (!file.size || file.size > 10 * 1024 * 1024) return AVATAR_SIZE_ERROR;
  return '';
}
