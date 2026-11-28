import { Link, useParams } from 'react-router';
import { Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PlaceholderPage({ title, description }: { title: string; description: string }) {
  const { id } = useParams();
  return <section className="page-section"><span className="eyebrow">Платформа вышивки</span><h1 className="page-title">{title}</h1><p className="muted">{description}</p><div className="empty-card"><Clock3 size={28} strokeWidth={1.5} aria-hidden="true" /><h2>Здесь скоро появится больше</h2><p>Раздел находится в разработке. Мы готовим удобное пространство для ваших работ.</p>{id && <p className="field-hint break-all">Отчёт: {id}</p>}<Button variant="outline" asChild><Link to="/">На главную</Link></Button></div></section>;
}
