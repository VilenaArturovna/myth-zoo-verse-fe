export const PASSWORD_HINT = '8–64 символа: заглавная и строчная латинские буквы и цифра. Спецсимвол необязателен';
export const PASSWORD_ERROR = `${PASSWORD_HINT}. Кириллица и пробельные символы запрещены.`;
export function validNewPassword(value: unknown): value is string {
  return typeof value === 'string' && [...value].length >= 8 && [...value].length <= 64
    && /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value)
    && !/[\p{Script=Cyrillic}\s\p{White_Space}]/u.test(value);
}
export function validCurrentPassword(value: string) { return [...value].length >= 1 && [...value].length <= 128; }
