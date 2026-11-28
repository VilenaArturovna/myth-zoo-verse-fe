import { describe, expect, it } from 'vitest';
import { avatarValidation, validateNames } from './model';
describe('profile validation matching backend DTOs', () => {
  it.each(['Вилена_2026', 'Имя-Фамилия', 'Latin_123', 'Ёжик', 'Cafe\u0301'])('accepts Cyrillic/Latin nickname %s', username => {
    const checked = validateNames({ firstName: '  Анна-Мария  ', username }); expect(checked.errors).toEqual({ firstName: '', username: '' }); expect(checked.values.firstName).toBe('Анна-Мария'); expect(checked.values.username).toBe(username.normalize('NFC'));
  });
  it.each(['', 'аб', 'a'.repeat(31), ' имя ', '日本語', 'имя@', 'ab cd'])('rejects invalid nickname %s', username => expect(validateNames({ firstName: 'Имя', username }).errors.username).toBeTruthy());
  it.each(['', ' ', '1', 'Имя!', 'a'.repeat(51)])('rejects invalid first name %s', firstName => expect(validateNames({ firstName, username: 'Nick' }).errors.firstName).toBeTruthy());
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts avatar type %s up to 10 MB', type => expect(avatarValidation(new File([new Uint8Array(10 * 1024 * 1024)], 'avatar', { type }))).toBe(''));
  it('rejects excessive size and other file types', () => { expect(avatarValidation(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'a', { type: 'image/jpeg' }))).toContain('10 МБ'); expect(avatarValidation(new File(['svg'], 'a.svg', { type: 'image/svg+xml' }))).toContain('JPG'); });
});

it.each(['image/heic', 'image/heif'])('rejects avatar format %s regardless of filename', type => { expect(avatarValidation(new File(['data'], 'photo.jpg', { type }))).toBe('Формат фотографии не поддерживается. Выберите изображение JPG, PNG или WebP.'); });
