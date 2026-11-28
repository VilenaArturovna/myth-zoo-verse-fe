import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { startTelegram } from '@/app/api';
import { sessionClient } from '@/auth/session';
import { loadTelegram, openTelegram, telegramResult } from '@/auth/telegram';
import type { TelegramAttempt, User } from '@/auth/types';
import { authError } from '@/auth/errors';
import { Button } from './ui/button';

export function TelegramButton({ onSuccess, disabled, onBusyChange }: { onSuccess: (user: User) => void; disabled?: boolean; onBusyChange: (busy: boolean) => void }) {
  const [attempt, setAttempt] = useState<TelegramAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isCompleting, setIsCompleting] = useState(false);
  const active = useRef(0);
  const completion = useRef(false);
  const releaseLock = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function finish() { if (timer.current) clearTimeout(timer.current); releaseLock.current?.(); releaseLock.current = null; setAttempt(null); setBusy(false); setIsCompleting(false); }
  useEffect(() => { onBusyChange(busy || !!attempt); return () => onBusyChange(false); }, [busy, attempt, onBusyChange]);
  useEffect(() => () => { active.current++; if (timer.current) clearTimeout(timer.current); releaseLock.current?.(); }, []);

  async function prepare() {
    setBusy(true); setMessage('');
    const runId = ++active.current;
    const run = async () => {
      try {
        await loadTelegram();
        const next = await startTelegram();
        if (active.current !== runId) return;
        setAttempt(next); setBusy(false);
        timer.current = setTimeout(() => {
          if (!completion.current && active.current === runId) { active.current++; setMessage('Время входа истекло. Начните новую попытку.'); finish(); }
        }, Math.max(0, Date.parse(next.expiresAt) - Date.now()));
        await new Promise<void>(resolve => { releaseLock.current = resolve; });
      } catch { if (active.current === runId) { setMessage('Не удалось подготовить вход через Telegram. Попробуйте снова.'); finish(); } }
    };
    if (navigator.locks) {
      await navigator.locks.request('platform-telegram-login', { ifAvailable: true }, async lock => {
        if (!lock) { setMessage('Вход через Telegram уже открыт в другой вкладке. Завершите его там.'); setBusy(false); return; }
        await run();
      });
    } else await run();
  }
  function open() {
    if (!attempt || !window.Telegram?.Login) return;
    if (Date.parse(attempt.expiresAt) <= Date.now()) { setMessage('Время входа истекло. Начните новую попытку.'); finish(); return; }
    const runId = active.current;
    setBusy(true); completion.current = false;
    try {
      openTelegram(window.Telegram.Login, attempt, result => {
        if (runId !== active.current || completion.current) return;
        const parsed = telegramResult(result);
        if ('message' in parsed) { active.current++; setMessage(parsed.message); finish(); return; }
        completion.current = true;
        setIsCompleting(true);
        if (timer.current) clearTimeout(timer.current);
        void sessionClient.login('/auth/telegram/complete', { attemptId: attempt.attemptId, idToken: parsed.idToken }).then(user => {
          if (runId === active.current) { active.current++; finish(); onSuccess(user); }
        }).catch((error: unknown) => { if (runId === active.current) { active.current++; setMessage(authError(error, 'telegram')); finish(); } }).finally(() => { completion.current = false; });
      });
    } catch { setMessage('Не удалось открыть Telegram. Разрешите всплывающие окна и повторите вход.'); finish(); }
  }
  function cancel() { if (completion.current) return; active.current++; setMessage('Вход через Telegram отменён.'); finish(); }
  return <div className="form-stack">
    <Button type="button" variant="outline" className="w-full" disabled={disabled || busy} onClick={() => attempt ? open() : void prepare()}><Send />{busy ? 'Ожидаем Telegram…' : attempt ? 'Открыть Telegram' : 'Войти через Telegram'}</Button>
    {attempt && <><p className="field-hint">{isCompleting ? 'Завершаем вход…' : busy ? 'Подтвердите вход в окне Telegram.' : 'Вход подготовлен. Нажмите «Открыть Telegram», чтобы продолжить.'}</p><Button type="button" variant="ghost" disabled={isCompleting} onClick={cancel}>Отменить вход</Button></>}
    {message && <p className="notice" role="status">{message}</p>}
  </div>;
}
