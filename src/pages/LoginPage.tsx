import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useLoginMutation } from '@/app/api';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { authenticated } from '@/auth/authSlice';
import { announceAuth } from '@/auth/bootstrap';
import { authError } from '@/auth/errors';
import { safeReturnTo } from '@/auth/guards';
import type { User } from '@/auth/types';
import { AuthCard, EmailField, PasswordField, readCredentials } from '@/components/AuthForm';
import { TelegramButton } from '@/components/TelegramButton';
import { Button } from '@/components/ui/button';

export default function LoginPage() {
  const [login, { isLoading }] = useLoginMutation();
  const [error, setError] = useState('');
  const [telegramActive, setTelegramActive] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAppSelector(state => state.auth.user);
  const returnTo = safeReturnTo(location.state?.returnTo);
  function success(nextUser: User) { dispatch(authenticated(nextUser)); announceAuth('login'); navigate(returnTo, { replace: true }); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    let credentials;
    try { credentials = readCredentials(event); } catch (validation) { setError((validation as Error).message); return; }
    try { const next = await login(credentials).unwrap(); if (next) success(next); } catch (failure) { setError(authError(failure, 'login')); }
  }
  if (user) return <Navigate to={returnTo} replace />;
  return <AuthCard title="Рады видеть вас снова" description="Войдите, чтобы продолжить работу над вышивкой.">
    <form className="form-stack" onSubmit={event => void submit(event)} aria-busy={isLoading}>
      <fieldset disabled={isLoading || telegramActive} className="form-stack"><EmailField /><PasswordField />
        <Link to="/forgot-password" className="text-link self-end text-sm">Забыли пароль?</Link>
        {error && <p role="alert" className="notice error">{error}</p>}
        <Button type="submit" className="w-full">{isLoading ? 'Входим…' : 'Войти'}{!isLoading && <ArrowRight />}</Button>
      </fieldset>
    </form>
    <div className="divider"><span>или</span></div>
    <TelegramButton disabled={isLoading} onSuccess={success} onBusyChange={setTelegramActive} />
    <p className="auth-bottom">Ещё нет аккаунта? <Link className="text-link" to="/register">Зарегистрироваться</Link></p>
    <p className="field-hint text-center">Не пришло письмо подтверждения? <Link className="text-link" to="/auth/resend-verification">Отправить ещё раз</Link></p>
  </AuthCard>;
}
