import { describe, expect, it } from 'vitest';
import { validNewPassword, validCurrentPassword } from './passwordPolicy';
describe('new-password policy', () => {
  it.each([
    ['Abcdef12', true], ['Aa1!aaa', false], ['Aa1!aaaa', true], ['Aa1!' + 'a'.repeat(16), true], ['Aa1!' + 'a'.repeat(60), true], ['Aa1!' + 'a'.repeat(61), false],
    ['Пароль1!', false], ['Password1!', true], ['password1!', false], ['PASSWORD1!', false], ['Password!!', false], ['Password12', true],
    ['Password1€', true], ['Password1😀', true], ['Aa1! aaa', false], [' Aa1!aaa', false], ['Aa1!aaa ', false],
    ['Aa1!aa\t', false], ['Aa1!aa\n', false], ['Aa1!aa\u00a0', false], ['Aa1!aa\u2003', false], ['Aa1!aa\ufeff', false],
  ])('checks %p without rewriting it: %s', (value, expected) => { expect(validNewPassword(value)).toBe(expected); });
  it.each(['x', 'legacy password', 'a'.repeat(128)])('accepts existing credentials %p independently', value => expect(validCurrentPassword(value)).toBe(true));
});
