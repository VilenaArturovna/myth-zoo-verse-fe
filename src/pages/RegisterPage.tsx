import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useRegisterMutation } from '@/app/api';
import { authError } from '@/auth/errors';
import { AuthCard, EmailField, PasswordField, readCredentials } from '@/components/AuthForm';
import { Button } from '@/components/ui/button';
import { ProfileNameFields } from '@/profile/ProfileNameFields';
import { AvatarPicker } from '@/profile/AvatarPicker';
import { usernameTaken, validateNames } from '@/profile/model';

export default function RegisterPage() {
  const [register, { isLoading }] = useRegisterMutation();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [names, setNames] = useState({ firstName: '', username: '' });
  const [nameErrors, setNameErrors] = useState({ firstName: '', username: '' });
  const [file, setFile] = useState<File | null>(null);
  const [deferredAvatar, setDeferredAvatar] = useState(false);
  const locked = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (locked.current) return; setError('');
    const checked = validateNames(names); setNameErrors(checked.errors);
    if (checked.errors.firstName || checked.errors.username) return;
    let credentials;
    try { credentials = readCredentials(event, true); if (!credentials.email) throw new Error('Введите email.'); }
    catch (validation) { setError((validation as Error).message); return; }
    locked.current = true;
    try {
      await register({ ...credentials, ...checked.values }).unwrap();
      setDeferredAvatar(!!file); setFile(null); setSent(true);
    } catch (failure) {
      if (usernameTaken(failure)) setNameErrors({ firstName: '', username: 'Этот никнейм уже занят.' });
      else setError(authError(failure));
    } finally { locked.current = false; }
  }
  return <AuthCard title={sent ? 'Проверьте вашу почту' : 'Начните с малого'} description={sent ? 'Для входа необходимо подтвердить email.' : 'Создайте аккаунт для ваших творческих проектов.'}>
    {sent ? <div className="form-stack"><p role="status">Запрос принят. Если адрес подходит для регистрации, на него придёт письмо с подтверждением. Доставка может занять несколько минут. Проверьте папку «Спам».</p>
      {deferredAvatar && <p>Аватар можно загрузить после входа в профиле.</p>}
      <Button asChild><Link to="/login">Перейти ко входу</Link></Button><Link className="text-link text-center" to="/auth/resend-verification">Запросить письмо повторно</Link></div>
      : <form className="form-stack" onSubmit={event => void submit(event)} aria-busy={isLoading} aria-label="Регистрация"><fieldset disabled={isLoading} className="form-stack">
        <ProfileNameFields values={names} errors={nameErrors} onChange={setNames} /><EmailField /><PasswordField isNew />
        <AvatarPicker file={file} onChange={setFile} />
        {error && <p className="notice error" role="alert">{error}</p>}<Button type="submit">{isLoading ? 'Создаём аккаунт…' : 'Зарегистрироваться'}</Button>
      </fieldset></form>}
    <p className="auth-bottom">Уже есть аккаунт? <Link className="text-link" to="/login">Войти</Link></p>
  </AuthCard>;
}
