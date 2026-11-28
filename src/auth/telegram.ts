import type { TelegramAttempt } from './types';

type TelegramResult = { id_token?: string; error?: string } | null;
interface TelegramLogin { auth(options: { client_id: number; scope: string[]; nonce: string; lang: string }, callback: (result: TelegramResult) => void): void }
declare global { interface Window { Telegram?: { Login: TelegramLogin } } }
let loading: Promise<TelegramLogin> | null = null;
export function loadTelegram(): Promise<TelegramLogin> {
  if (window.Telegram?.Login) return Promise.resolve(window.Telegram.Login);
  if (!loading) {
    loading = new Promise<TelegramLogin>((resolve, reject) => {
      const script = document.createElement('script');
      const timeout = window.setTimeout(fail, 15000);
      function fail() { clearTimeout(timeout); script.remove(); reject(new Error('Telegram unavailable')); }
      script.src = 'https://oauth.telegram.org/js/telegram-login.js?6';
      script.async = true;
      script.onerror = fail;
      script.onload = () => { clearTimeout(timeout); if (window.Telegram?.Login) resolve(window.Telegram.Login); else fail(); };
      document.head.append(script);
    }).catch(error => { loading = null; throw error; });
  }
  return loading;
}
export function telegramResult(result: TelegramResult): { idToken: string } | { message: string } {
  if (result?.error) return { message: /cancel|closed|denied|access_denied/i.test(result.error) ? 'Вход через Telegram отменён. Вы можете попробовать снова.' : 'Telegram не смог выполнить вход. Попробуйте снова.' };
  if (!result?.id_token) return { message: 'Вход через Telegram отменён. Вы можете попробовать снова.' };
  return { idToken: result.id_token };
}
export function openTelegram(login: TelegramLogin, attempt: TelegramAttempt, callback: (result: TelegramResult) => void) {
  login.auth({ client_id: Number(attempt.clientId), scope: attempt.scope, nonce: attempt.nonce, lang: 'ru' }, callback);
}
