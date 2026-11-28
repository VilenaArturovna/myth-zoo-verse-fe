import { CircleAlert, Clock3 } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

export function LoadingPage() { return <div className="status-page" role="status"><Clock3 aria-hidden="true" size={24} /><h1 className="page-title">Загружаем ваш профиль</h1><p>Это займёт несколько секунд.</p></div>; }
export function StatusPage({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return <section className="status-page"><CircleAlert aria-hidden="true" size={26} /><h1 className="page-title">{title}</h1><p>{description}</p>{children}</section>;
}
export function RouteError() {
  return <main className="container"><StatusPage title="Не удалось открыть страницу" description="Обновите страницу и попробуйте ещё раз."><Button onClick={() => window.location.reload()}>Обновить страницу</Button><Link to="/">На главную</Link></StatusPage></main>;
}
