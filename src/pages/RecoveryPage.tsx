import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useForgotPasswordMutation, useResendVerificationMutation, useResetPasswordMutation, useVerifyEmailMutation, api } from '@/app/api';
import { useAppDispatch } from '@/app/hooks';
import { sessionClient } from '@/auth/session';
import { signedOut } from '@/auth/authSlice';
import { announceAuth } from '@/auth/bootstrap';
import { authError } from '@/auth/errors';
import { getLinkToken, clearLinkToken } from '@/auth/linkToken';
import { AuthCard, EmailField, PasswordField, readCredentials } from '@/components/AuthForm';
import { Button } from '@/components/ui/button';

export function EmailRequestPage({ verification = false }: { verification?: boolean }) {
  const [forgot, forgotState] = useForgotPasswordMutation();
  const [resend, resendState] = useResendVerificationMutation();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const busy = forgotState.isLoading || resendState.isLoading;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const email = String(new FormData(event.currentTarget).get('email') || '').trim().toLowerCase();
    if (!/^[\x21-\x7e]+$/.test(email)) { setError('Введите email латинскими символами.'); return; }
    try { await (verification ? resend({ email }) : forgot({ email })).unwrap(); setSent(true); } catch (failure) { setError(authError(failure)); }
  }
  return <AuthCard title={verification ? 'Подтверждение почты' : 'Забыли пароль?'} description={verification ? 'Запросите новое письмо с подтверждением email.' : 'Отправим ссылку для установки нового пароля.'}>
    {sent ? <div className="form-stack"><p role="status" className="notice">Запрос принят. Если для этого адреса доступно действие, письмо будет отправлено. Проверьте почту и папку «Спам». Доставка не гарантирована.</p><Button variant="outline" onClick={() => setSent(false)}>Отправить ещё раз</Button><p className="field-hint">Повторный запрос доступен не раньше чем через минуту.</p></div> : <form className="form-stack" onSubmit={event => void submit(event)} aria-busy={busy}><fieldset disabled={busy} className="form-stack"><EmailField />{error && <p className="notice error" role="alert">{error}</p>}<Button type="submit">{busy ? 'Отправляем…' : 'Отправить ссылку'}</Button></fieldset></form>}
    <p className="auth-bottom"><Link className="text-link" to="/login">Вернуться ко входу</Link></p>
  </AuthCard>;
}

export function TokenPage({ reset = false }: { reset?: boolean }) {
  const [token] = useState(getLinkToken);
  const [verify, verifyState] = useVerifyEmailMutation();
  const [resetPassword, resetState] = useResetPasswordMutation();
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const dispatch = useAppDispatch();
  const busy = verifyState.isLoading || resetState.isLoading;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    let password = '';
    if (reset) { try { password = readCredentials(event, true).password; } catch (validation) { setError((validation as Error).message); return; } }
    try {
      if (reset) { await resetPassword({ token, password }).unwrap(); sessionClient.clear(); dispatch(signedOut()); dispatch(api.util.resetApiState()); announceAuth('logout'); }
      else await verify({ token }).unwrap();
      clearLinkToken(); setDone(true);
    } catch (failure) { setError(authError(failure, 'link')); }
  }
  return <AuthCard title={done ? (reset ? 'Пароль изменён' : 'Почта подтверждена') : (reset ? 'Новый пароль' : 'Подтвердите вашу почту')} description={done ? 'Теперь вы можете войти с email и паролем.' : reset ? 'Придумайте новый пароль для вашего аккаунта.' : 'Нажмите кнопку, чтобы завершить подтверждение.'}>
    {done ? <Button className="w-full" asChild><Link to="/login">Войти</Link></Button> : !token ? <div className="form-stack"><p className="notice error" role="alert">В ссылке нет действительного токена. Запросите новое письмо. После обновления страницы ссылку нужно открыть из письма заново.</p><Button asChild><Link to={reset ? '/forgot-password' : '/auth/resend-verification'}>Запросить письмо</Link></Button></div> : <form className="form-stack" onSubmit={event => void submit(event)} aria-busy={busy}><fieldset disabled={busy} className="form-stack">{reset && <PasswordField isNew />}{error && <><p role="alert" className="notice error">{error}</p><Link className="text-link" to={reset ? '/forgot-password' : '/auth/resend-verification'}>Запросить новое письмо</Link></>}<Button type="submit">{busy ? 'Сохраняем…' : reset ? 'Сохранить пароль' : 'Подтвердить email'}</Button></fieldset></form>}
  </AuthCard>;
}
