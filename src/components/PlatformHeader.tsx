import { skipToken } from '@reduxjs/toolkit/query';
import { useReviewQueueCountQuery } from '@/review/api';
import { NavLink } from 'react-router';
import { ClipboardCheck, Settings } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { Button } from './ui/button';
import { PlatformMenu } from './PlatformMenu';

interface PlatformHeaderProps {
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
}

export function PlatformHeader({ className = '', buttonClassName = '', menuClassName = '' }: PlatformHeaderProps) {
  const { user } = useAppSelector(state => state.auth);
  const focused = useAppSelector(state => state.api?.config.focused ?? true);
  const canReview = user && ['admin', 'reviewer'].includes(user.role);
  const { currentData, isError } = useReviewQueueCountQuery(canReview ? user.id : skipToken, {
    // Cancel an already scheduled poll as soon as focus is lost as well.
    pollingInterval: focused ? 300000 : 0,
    skipPollingIfUnfocused: true,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const count = !isError ? currentData?.count ?? 0 : 0;
  const actionClassName = `platform-header-button ${buttonClassName}`;
  return <header className={`header ${className}`}>
    <nav className="container header-inner platform-navigation" aria-label="Навигация платформы">
      <PlatformMenu buttonClassName={actionClassName} menuClassName={menuClassName} />
      <div className="platform-header-actions">
        {canReview && <Button variant="ghost" className={actionClassName} asChild><NavLink to="/review"><ClipboardCheck aria-hidden="true" />Отчёты{count > 0 && <span className="review-queue-badge" aria-label={`Отчётов в очереди: ${count}`}>{count}</span>}</NavLink></Button>}
        <Button variant="ghost" className={actionClassName} asChild><NavLink to={user ? '/profile' : '/login'} state={user ? undefined : { returnTo: '/profile' }}><Settings aria-hidden="true" />Настройки</NavLink></Button>
      </div>
    </nav>
  </header>;
}
