import { Link } from 'react-router';
import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { useCurrentUser } from '@/profile/useCurrentUser';
import { useAppDispatch } from '@/app/hooks';
import { authenticated } from '@/auth/authSlice';
import { formatDate } from '@/lib/format';
import { LoadingPage } from '@/components/StatusPage';
import { QueryError } from '@/components/QueryFeedback';
import { Button } from '@/components/ui/button';
import { useSignOut } from '@/profile/useSignOut';
import { authError } from '@/auth/errors';
import { ProfileEditor } from '@/profile/ProfileEditor';
import { AvatarEditor } from '@/profile/AvatarEditor';
import { PasswordChange } from '@/profile/PasswordChange';

const roles = { user: 'Участник', reviewer: 'Проверяющий', admin: 'Администратор' };
export default function ProfilePage() {
  const { user, isLoading, error, refetch, isFetching } = useCurrentUser();
  const dispatch = useAppDispatch();
  const [active, setActive] = useState<'profile' | 'avatar' | 'password' | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  function toggle(form: 'profile' | 'avatar' | 'password') { if (!busy) { setActive(active === form ? null : form); setNotice(''); } }
  function saved(message: string) { setActive(null); setNotice(message); }
  const { signOut, isLoading: signingOut, error: logoutError } = useSignOut();
  useEffect(() => { if (user) dispatch(authenticated(user)); }, [user, dispatch]);
  if (!user && isLoading) return <LoadingPage />;
  if (!user) return <QueryError title="Не удалось загрузить профиль" error={error} message={authError(error)} retry={() => void refetch()} busy={isFetching} />;
  const joined = formatDate(user.createdAt);
  return <section className="page-section profile-page"><h1 className="page-title">Мой профиль</h1>
    {error && <QueryError title="Не удалось обновить профиль" error={error} message={authError(error)} retry={() => void refetch()} busy={isFetching} />}
    <div className="profile-card compact-profile">
      <AvatarEditor avatarUrl={user.avatarUrl} editing={active === 'avatar'} onClose={() => setActive(null)} onBusyChange={setBusy}><div><h2>{user.username || 'Ваш аккаунт'}</h2><p className="muted">{roles[user.role] || 'Участник'}</p></div></AvatarEditor>
      <dl className="profile-meta">
        {user.email && <div><dt>Email</dt><dd>{user.email}{!user.emailVerifiedAt && <Link to="/auth/resend-verification" className="text-link block">Подтвердить почту</Link>}</dd></div>}
        {joined && <div><dt>Дата регистрации</dt><dd><time dateTime={user.createdAt}>{joined}</time></dd></div>}
      </dl>
      <div className="profile-form-actions" aria-label="Действия профиля">
        <Button variant="outline" disabled={busy} aria-expanded={active === 'profile'} onClick={() => toggle('profile')}>Редактировать профиль</Button>
        <Button variant="outline" disabled={busy} aria-expanded={active === 'avatar'} onClick={() => toggle('avatar')}>Изменить фото</Button>
        {user.hasPassword && <Button variant="outline" disabled={busy} aria-expanded={active === 'password'} onClick={() => toggle('password')}>Изменить пароль</Button>}
      </div>
      {active === 'profile' && <ProfileEditor user={user} onSaved={() => saved('Профиль сохранён.')} onCancel={() => setActive(null)} onBusyChange={setBusy} />}
      {active === 'password' && user.hasPassword && <PasswordChange onSaved={() => saved('Пароль изменён. Другие сеансы завершены.')} onCancel={() => setActive(null)} onBusyChange={setBusy} />}
      {notice && <p className="notice" role="status">{notice}</p>}
      {logoutError && <p role="alert" className="notice error">{authError(logoutError)}</p>}
      <Button variant="ghost" disabled={signingOut || busy} onClick={() => void signOut()}><LogOut />{signingOut ? 'Выходим…' : 'Выйти из аккаунта'}</Button>
    </div>
  </section>;
}
