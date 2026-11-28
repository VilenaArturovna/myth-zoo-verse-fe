import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useEmbroideryProjectsQuery, useEmbroideryProjectSummaryQuery } from './api';
import { defaultSort, embroideryError, statuses, statusLabels, type ProjectSummary, type Sort, type Status } from './model';
import { ProjectCard } from './ProjectCard';
import './embroidery.css';
import { EmbroideryNav } from './EmbroideryNav';

function StatusTab({ status, selected, select, summary, failed }: { status: Status; selected: boolean; select: () => void; summary?: ProjectSummary; failed: boolean }) {
  const count = summary?.counts[status];
  const limit = status !== 'completed' && summary?.hasPremium === false ? summary.freeLimits[status] : null;
  return <button type="button" aria-pressed={selected} onClick={select} className="embroidery-tab">{statusLabels[status]} <span>{count == null ? (failed ? '—' : '…') : limit != null ? `${count} из ${limit}` : count}</span></button>;
}
export default function MyEmbroideryPage() {
  const [params, setParams] = useSearchParams();
  const rawStatus = params.get('status');
  const status: Status = statuses.includes(rawStatus as Status) ? rawStatus as Status : 'inProgress';
  const page = Math.min(100000, Math.max(1, Number(params.get('page')) || 1));
  const q = params.get('q') || '';
  const [search, setSearch] = useState(q);
  const sortValue = params.get(`sort_${status}`);
  const sort = (['lastActivity', 'createdAt', 'title', ...(status === 'completed' ? ['completedAt'] : [])].includes(sortValue || '') ? sortValue : defaultSort(status)) as Sort;
  function update(changes: Record<string, string>) { setParams(current => { const next = new URLSearchParams(current); Object.entries(changes).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key)); return next; }); }
  useEffect(() => { setSearch(q); }, [q]);
  // Search is submitted explicitly, so every keystroke does not trigger a request.
  const result = useEmbroideryProjectsQuery({ status, q: q.trim() || undefined, sort, direction: sort === 'title' ? 'asc' : 'desc', page: Math.floor(page), limit: 24 }, { refetchOnMountOrArgChange: true, refetchOnFocus: true, refetchOnReconnect: true });
  const thumbnailRetries = useRef(new Map<string, number>());
  function refreshThumbnails() {
    const key = JSON.stringify([status, q, sort, Math.floor(page)]);
    const previous = thumbnailRetries.current.get(key);
    // Coalesce all failed cards into one list refresh, with at most one automatic
    // retry per five minutes for these filters, even if new signed URLs also fail.
    if (previous !== undefined && Date.now() - previous < 300000) return;
    thumbnailRetries.current.set(key, Date.now());
    void result.refetch();
  }
  const summary = useEmbroideryProjectSummaryQuery();
  const data = result.currentData;
  return <section className="page-section embroidery-page">
    <EmbroideryNav />
    <Link to="/embroidery/statistics" className="muted">Моя статистика</Link>
    <div className="page-heading"><div><span className="eyebrow">Дневник вышивки</span><h1 className="page-title">Мои вышивки</h1></div><Button asChild><Link to="/embroidery/new"><Plus aria-hidden="true" />Добавить вышивку</Link></Button></div>
    <nav aria-label="Статусы вышивок" aria-busy={summary.isLoading} className="embroidery-tabs">{statuses.map(item => <StatusTab key={item} status={item} selected={status === item} select={() => update({ status: item, page: '' })} summary={summary.data} failed={!!summary.error} />)}</nav>
    {summary.error && <QueryError title="Не удалось загрузить счётчики вышивок" error={summary.error} message={embroideryError(summary.error)} retry={() => void summary.refetch()} busy={summary.isFetching} />}
    <form className="embroidery-filters" role="search" onSubmit={event => { event.preventDefault(); update({ q: search.trim(), page: '' }); }}><div className="field"><label htmlFor="embroidery-search">Поиск по названию, дизайнеру или артикулу</label><div className="embroidery-search"><Input id="embroidery-search" type="search" maxLength={255} value={search} onChange={event => setSearch(event.target.value)} /><Button type="submit" variant="outline">Найти</Button></div></div><div className="field"><label htmlFor="embroidery-sort">Сортировка</label><select id="embroidery-sort" value={sort} onChange={event => update({ [`sort_${status}`]: event.target.value, page: '' })}><option value="lastActivity">По последней активности</option><option value="createdAt">По дате добавления</option><option value="title">По названию</option>{status === 'completed' && <option value="completedAt">По дате завершения</option>}</select></div></form>
    {result.isFetching && <QueryLoading label="Загружаем вышивки…" />}
    {result.error && <QueryError error={result.error} message={embroideryError(result.error)} retry={() => void result.refetch()} busy={result.isFetching} />}
    {!result.error && data && <><p className="muted embroidery-total">Найдено: {data.total}</p>{data.data.length ? <div className="embroidery-grid">{data.data.map(project => <ProjectCard key={project.id} project={project} onThumbnailError={refreshThumbnails} />)}</div> : <div className="workspace-card embroidery-empty"><h2>{q ? 'Ничего не найдено' : 'Здесь пока нет вышивок'}</h2><p>{q ? 'Попробуйте другое название, дизайнера или артикул.' : 'Добавьте вышивку, чтобы сохранить её в своём дневнике.'}</p><Button variant="outline" asChild><Link to="/embroidery/new">Добавить вышивку</Link></Button></div>}
    {(data.total > data.limit || page > 1) && <nav className="embroidery-pagination" aria-label="Страницы вышивок"><Button variant="outline" disabled={page <= 1 || result.isFetching} onClick={() => update({ page: String(page - 1) })}>Назад</Button><span>Страница {Math.floor(page)} из {Math.max(1, Math.ceil(data.total / data.limit))}</span><Button variant="outline" disabled={page * data.limit >= data.total || result.isFetching} onClick={() => update({ page: String(page + 1) })}>Далее</Button></nav>}</>}
  </section>;
}
