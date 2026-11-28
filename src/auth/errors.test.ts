import { describe, it, expect } from 'vitest';
import { ApiError, authError } from './errors';
import { telegramResult } from './telegram';

describe('auth errors', () => {
  it('keeps bad credentials and unverified accounts indistinguishable', () => { expect(authError(new ApiError(401), 'login')).toContain('подтверждение почты'); });
  it('explains expired one-time links', () => { expect(authError({ status: 400 }, 'link')).toContain('истекла'); });
  it('explains rate limits', () => { expect(authError({ status: 429 })).toContain('Слишком много'); });
  it('explains CSRF failure', () => { expect(authError({ status: 403 })).toContain('безопасности'); });
  it('never shows server-provided secrets or raw error messages', () => { expect(authError({ status: 500, message: 'secret' })).not.toContain('secret'); });
  it('handles offline state', () => { expect(authError(new ApiError(0))).toContain('соединение'); });
  it('handles unavailable Telegram keys', () => { expect(authError(new ApiError(503, 'TELEGRAM_KEYS_UNAVAILABLE'), 'telegram')).toContain('недоступен'); });
});
describe('Telegram callback', () => {
  it('extracts only the ID token for server verification', () => { expect(telegramResult({ id_token: 'test' })).toEqual({ idToken: 'test' }); });
  it('handles cancellation', () => { expect(telegramResult({ error: 'access_denied' })).toMatchObject({ message: expect.stringContaining('отменён') }); });
  it('handles empty callback', () => { expect(telegramResult(null)).toMatchObject({ message: expect.stringContaining('отменён') }); });
  it('does not display raw Telegram errors', () => { expect(telegramResult({ error: 'secret-provider-value' })).toEqual({ message: 'Telegram не смог выполнить вход. Попробуйте снова.' }); });
});
