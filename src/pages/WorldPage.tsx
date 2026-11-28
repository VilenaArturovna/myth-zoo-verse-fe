import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { authError } from '@/auth/errors';
import { useCurrentUser } from '@/profile/useCurrentUser';
import { useMyReportsQuery } from '@/reports/api';
import { summarizeReports } from '@/reports/model';
import { ReportEntry } from '@/reports/ReportEntry';
import { pluralizeRu } from '@/lib/format';
import { HomeSectionCard } from '@/components/HomeSectionCard';
import { StatCard } from '@/components/StatCard';
import { Button } from '@/components/ui/button';
import { QueryError } from '@/components/QueryFeedback';
import { LoadingPage } from '@/components/StatusPage';

function FutureSections({ withReports = false }: { withReports?: boolean }) {
  return <section className="future-sections" aria-labelledby="future-title">
    <div className="section-heading">
      <h2 id="future-title">{withReports ? 'Ваше пространство' : 'Впереди ещё больше'}</h2>
      <span className="muted text-sm">{withReports ? 'Всё для вашего творчества' : 'Будущие разделы'}</span>
    </div>
    <div className={withReports ? 'home-sections-grid' : 'future-grid'}>
      {withReports && <>
        <HomeSectionCard title="Мои отчёты" description="Этапы работы и ваш прогресс" theme="lavender" illustration="/images/watercolor/reports-clipboard.webp" to="/reports" />
        <HomeSectionCard title="Все отчёты" description="Вдохновение в работах участников" theme="sage" illustration="/images/watercolor/catalog-hoop.webp" to="/gallery" />
      </>}
      <HomeSectionCard title="Цветочный бутик" description="Место для будущей игры" theme="peach" illustration="/images/watercolor/flower-cart.webp" comingSoon />
      {withReports && <HomeSectionCard title="Дневник вышивки" description="Ваши вышивки и творческие планы" theme="neutral" illustration="/images/watercolor/embroidery-diary.webp" to="/embroidery/my" />}
      <HomeSectionCard title="Общий каталог" description="Вдохновение в вышивках участников" theme="sage" illustration="/images/watercolor/catalog-hoop.webp" to="/embroidery/catalog" />
    </div>
  </section>;
}

export default function WorldPage() {
  const { status, user: sessionUser } = useAppSelector(state => state.auth);
  const { user, error: profileError, refetch: reloadProfile, isFetching: profileRefreshing } = useCurrentUser();
  const reports = useMyReportsQuery(undefined, { skip: !sessionUser });
  if (status === 'loading') return <LoadingPage />;
  if (!user) return <>
    <section className="hero"><span className="eyebrow">Пространство для творчества</span><h1 className="page-title">Стежок за стежком.<br />В своём ритме.</h1><p>Сохраняйте этапы работы, отправляйте отчёты на проверку и следите за подтверждённым прогрессом.</p><div className="hero-actions"><Button asChild><Link to="/register">Создать аккаунт<ArrowRight /></Link></Button><Button variant="outline" asChild><Link to="/login">Войти</Link></Button><Button variant="ghost" asChild><Link to="/gallery">Все отчёты</Link></Button></div></section>
    <FutureSections />
  </>;
  const waiting = reports.data ? summarizeReports(reports.data).waiting : null;
  return <section className="page-section dashboard">
    <div className="dashboard-welcome" data-long-greeting={(user.firstName?.length ?? 0) > 24}>
      <img className="welcome-illustration" src="/images/watercolor/hero-background.webp" width={1672} height={941} alt="" aria-hidden="true" loading="eager" decoding="async" fetchPriority="high" />
      <div className="workspace-hero__content">
      <span className="eyebrow">Время для творчества</span>
      <h1 className="welcome-heading">{user.firstName ? <>Здравствуйте,{' '}<span className="welcome-name">{user.firstName}!</span></> : 'С возвращением!'}</h1>
      <p><span className="welcome-description-line">Рады видеть тебя на платформе</span>{' '}<span className="welcome-description-line">для любителей вышивки ♡</span></p>
      </div>
    </div>
    {profileError && <QueryError title="Не удалось обновить профиль" error={profileError} message={authError(profileError)} retry={() => void reloadProfile()} busy={profileRefreshing} />}
    <div className="stats-grid">
      <StatCard title="Вы вышили" value={user.totalStitches} caption={pluralizeRu(user.totalStitches, ['крестик', 'крестика', 'крестиков'])} theme="neutral" />
      <StatCard title="На проверке" value={reports.error ? null : waiting} caption={reports.error ? 'Не удалось загрузить отчёты' : waiting === null ? 'Загружаем…' : pluralizeRu(waiting, ['отчёт', 'отчёта', 'отчётов'])} theme="lavender" to="/reports" />
    </div>
    <section className="home-draft-section" aria-labelledby="draft-title">
      <div className="section-heading"><h2 id="draft-title">Продолжим вышивать</h2></div>
      <ReportEntry reports={reports.data} loading={reports.isLoading} error={reports.error} retry={reports.refetch} refreshing={reports.isFetching} />
    </section>
    <FutureSections withReports />
  </section>;
}
