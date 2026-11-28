import { Navigate, Outlet, useLocation } from 'react-router';
import { useAppSelector } from '@/app/hooks';
import { LoadingPage, StatusPage } from '@/components/StatusPage';
import { Button } from '@/components/ui/button';
import { restoreSession } from './bootstrap';
import type { Role } from './types';

export function safeReturnTo(value: unknown): string {
  return typeof value === 'string' && /^\/(?!\/)/.test(value) && !/[\\\u0000-\u0020]/.test(value) && !/^\/(login|register|forgot-password|auth)(\/|\?|$)/.test(value) ? value : '/';
}
export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { status, user, error } = useAppSelector(state => state.auth);
  const location = useLocation();
  if (status === 'loading') return <LoadingPage />;
  if (status === 'error') return <StatusPage title="Не удалось восстановить сессию" description={error || 'Попробуйте снова.'}><Button onClick={() => void restoreSession()}>Повторить</Button></StatusPage>;
  if (!user) return <Navigate to="/login" state={{ returnTo: location.pathname + location.search }} replace />;
  if (roles && !roles.includes(user.role)) return <StatusPage title="Доступ ограничен" description="Эта страница доступна проверяющим и администраторам." />;
  return <Outlet />;
}
