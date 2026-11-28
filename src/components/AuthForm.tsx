import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { PASSWORD_HINT, PASSWORD_ERROR, validNewPassword, validCurrentPassword } from '@/auth/passwordPolicy';
import { Input } from './ui/input';
import { Button } from './ui/button';

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="auth-wrap"><div className="auth-intro"><span className="eyebrow">Личное пространство</span><h1 className="page-title">{title}</h1><p>{description}</p></div><section className="auth-card">{children}</section></div>;
}
export function PasswordField({ isNew = false }: { isNew?: boolean }) {
  const [visible, setVisible] = useState(false);
  return <div className="field"><label htmlFor="password">{isNew ? 'Новый пароль' : 'Пароль'}</label><div className="password-wrap"><Input id="password" name="password" required type={visible ? 'text' : 'password'} autoComplete={isNew ? 'new-password' : 'current-password'} aria-describedby={isNew ? 'password-hint' : undefined} className="pr-12" /><Button type="button" variant="ghost" className="password-toggle" aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'} aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</Button></div>{isNew && <p id="password-hint" className="field-hint">{PASSWORD_HINT}</p>}</div>;
}
export function EmailField({ defaultValue = '' }: { defaultValue?: string }) {
  return <div className="field"><label htmlFor="email">Email</label><Input id="email" name="email" type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" placeholder="you@example.com" required maxLength={254} defaultValue={defaultValue} /></div>;
}
export function readCredentials(event: FormEvent<HTMLFormElement>, isNew = false) {
  const form = new FormData(event.currentTarget);
  const email = String(form.get('email') || '').trim().toLowerCase();
  const password = String(form.get('password') || '');
  if (email && (!/^[\x21-\x7e]+$/.test(email) || email.length > 254)) throw new Error('Введите email латинскими символами. Для международного домена используйте punycode.');
  if (isNew ? !validNewPassword(password) : !validCurrentPassword(password)) throw new Error(isNew ? PASSWORD_ERROR : 'Пароль должен содержать от 1 до 128 символов.');
  return { email, password };
}
