export class ApiError extends Error {
  status: number;
  code?: string;
  safeMessage?: string;
  constructor(status: number, code?: string, safeMessage?: string) {
    super('API request failed');
    this.status = status;
    this.code = code;
    this.safeMessage = safeMessage;
  }
}

export function authError(error: unknown, context: 'login' | 'link' | 'general' | 'telegram' = 'general'): string {
  const value = error instanceof ApiError ? error : error && typeof error === 'object' && 'status' in error ? error as { status: unknown; code?: string } : null;
  if (!value || value.status === 0 || typeof value.status === 'string') return 'Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.';
  if (value.status === 429) return 'Слишком много попыток. Подождите несколько минут и повторите.';
  if (value.status === 403) return 'Сервер отклонил проверку безопасности. Обновите страницу и попробуйте снова.';
  if (value.status === 409) return context === 'telegram' ? 'Попытка входа уже использована или заменена. Начните вход через Telegram заново.' : 'Сессия обновляется в другой вкладке. Повторите действие.';
  if (value.status === 401) return context === 'login' ? 'Не удалось войти. Проверьте email, пароль и подтверждение почты.' : context === 'telegram' ? 'Попытка Telegram истекла или недействительна. Начните вход заново.' : 'Сессия завершена. Войдите снова.';
  if (value.status === 400) return context === 'link' ? 'Ссылка недействительна или истекла. Запросите новое письмо.' : 'Проверьте введённые данные.';
  if (value.status === 413) return 'Слишком большой запрос. Проверьте введённые данные.';
  return 'Сервис временно недоступен. Попробуйте позже.';
}
