import { useRef, useState, type FormEvent } from 'react';
import { authError } from '@/auth/errors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useChangePasswordMutation } from './api';
import { PASSWORD_ERROR, PASSWORD_HINT, validCurrentPassword, validNewPassword } from '@/auth/passwordPolicy';

export function PasswordChange({ onSaved, onCancel, onBusyChange }: { onSaved: () => void; onCancel: () => void; onBusyChange: (busy: boolean) => void }) {
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirmation: '' });
  const [error, setError] = useState('');
  const [change, { isLoading }] = useChangePasswordMutation(); const locked = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (locked.current) return; setError('');
    if (!validCurrentPassword(values.currentPassword)) { setError('Текущий пароль: от 1 до 128 символов.'); return; }
    if (!validNewPassword(values.newPassword)) { setError(PASSWORD_ERROR); return; }
    if (values.newPassword !== values.confirmation) { setError('Новые пароли не совпадают.'); return; }
    locked.current = true; onBusyChange(true);
    try {
      await change({ currentPassword: values.currentPassword, newPassword: values.newPassword }).unwrap();
      setValues({ currentPassword: '', newPassword: '', confirmation: '' }); onSaved();
    } catch (failure) {
      const value = failure as { code?: string; status?: number };
      setError(value.code === 'CURRENT_PASSWORD_INVALID' ? 'Текущий пароль неверен.' : value.code === 'PASSWORD_NOT_AVAILABLE' ? 'Смена пароля для этого аккаунта недоступна.' : value.status === 400 ? `Проверьте новый пароль. ${PASSWORD_ERROR}` : authError(failure));
    } finally { locked.current = false; onBusyChange(false); }
  }
  return <section className="profile-section"><h2>Безопасность</h2><form className="profile-form" aria-label="Смена пароля" onSubmit={event => void submit(event)} aria-busy={isLoading}>
    <fieldset disabled={isLoading} className="profile-form">
      {([['currentPassword', 'Текущий пароль'], ['newPassword', 'Новый пароль'], ['confirmation', 'Повтор нового пароля']] as const).map(([name, label]) => <div className="field" key={name}><label htmlFor={name}>{label}</label><Input id={name} type="password" autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'} required value={values[name]} onChange={event => setValues({ ...values, [name]: event.target.value })} /></div>)}
      {error && <p className="notice error" role="alert">{error}</p>}
      <p className="field-hint">{PASSWORD_HINT}. Без пробелов.</p><Button type="button" variant="ghost" onClick={onCancel}>Отмена</Button><Button type="submit">{isLoading ? 'Сохраняем…' : 'Сменить пароль'}</Button>
    </fieldset>
  </form></section>;
}
