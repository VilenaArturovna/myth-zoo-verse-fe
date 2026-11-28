import { useRef, useState, type FormEvent } from 'react';
import type { User } from '@/auth/types';
import { authError } from '@/auth/errors';
import { Button } from '@/components/ui/button';
import { useUpdateProfileMutation } from './api';
import { ProfileNameFields } from './ProfileNameFields';
import { usernameTaken, validateNames } from './model';

export function ProfileEditor({ user, onSaved, onCancel, onBusyChange }: { user: User; onSaved: () => void; onCancel: () => void; onBusyChange: (busy: boolean) => void }) {
  const [values, setValues] = useState({ firstName: user.firstName ?? '', username: user.username ?? '' });
  const [errors, setErrors] = useState({ firstName: '', username: '' });
  const [error, setError] = useState('');
  const [save, { isLoading }] = useUpdateProfileMutation();
  const locked = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (locked.current) return;
    const checked = validateNames(values); setErrors(checked.errors); setError('');
    if (checked.errors.firstName || checked.errors.username) return;
    locked.current = true; onBusyChange(true);
    try { await save(checked.values).unwrap(); onSaved(); }
    catch (failure) { if (usernameTaken(failure, true)) setErrors({ firstName: '', username: 'Этот никнейм уже занят.' }); else setError(authError(failure)); }
    finally { locked.current = false; onBusyChange(false); }
  }
  return <form onSubmit={event => void submit(event)} className="profile-form" aria-label="Редактирование профиля" aria-busy={isLoading}>
    <fieldset disabled={isLoading} className="profile-form"><ProfileNameFields values={values} errors={errors} onChange={setValues} />
      {error && <p role="alert" className="notice error">{error}</p>}
      <div className="profile-form-actions"><Button type="submit">{isLoading ? 'Сохраняем…' : 'Сохранить'}</Button><Button type="button" variant="ghost" onClick={onCancel}>Отмена</Button></div>
    </fieldset>
  </form>;
}