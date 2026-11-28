import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { embroideryError } from './model';
import { catalogFilters, catalogPageCount, catalogScroll, distinctProjects, rememberCatalogScroll, type CatalogFilters as Filters } from './catalogModel';
import { useEmbroideryCatalogInfiniteQuery } from './catalogApi';
import { CatalogFilters } from './CatalogFilters';
import { CatalogProjectCard } from './CatalogProjectCard';
import { EmbroideryNav } from './EmbroideryNav';
import './embroidery.css';

export default function EmbroideryCatalogPage() {
  const [params, setParams] = useSearchParams();
  const filters = catalogFilters(params);
  const change = useCallback((changes: Record<string, string>) => { setParams(current => { const next = new URLSearchParams(current); next.delete('pages'); for (const [key, value] of Object.entries(changes)) { if (value.trim()) next.set(key, value.trim()); else next.delete(key); } return next; }, { preventScrollReset: true, replace: true }); }, [setParams]);
  return <section className="page-section embroidery-page"><EmbroideryNav /><h1 className="page-title">Общий каталог</h1>
    <CatalogFilters params={params} onChange={change} onReset={() => setParams({}, { preventScrollReset: true, replace: true })} />
    <CatalogResults key={JSON.stringify(filters)} filters={filters} targetPages={catalogPageCount(params)} />
  </section>;
}
function CatalogResults({ filters, targetPages }: { filters: Filters; targetPages: number }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const result = useEmbroideryCatalogInfiniteQuery(filters, { refetchOnMountOrArgChange: 240, refetchOnFocus: true, refetchOnReconnect: true });
  const data = result.currentData;
  const pages = data?.pages ?? [];
  const visiblePages = pages.slice(0, targetPages);
  const projects = distinctProjects(visiblePages);
  const hasMore = pages.length > targetPages || result.hasNextPage;
  const total = pages.at(-1)?.total;
  const restoring = useRef(false);
  const savedY = useRef(catalogScroll(location.key) ?? (typeof location.state?.catalogRestoreY === 'number' ? location.state.catalogRestoreY : undefined));
  useEffect(() => {
    if (result.hasNextPage && !result.isFetching && !result.error && pages.length < targetPages) void result.fetchNextPage();
  }, [result, pages.length, targetPages]);
  useEffect(() => {
    if (restoring.current || savedY.current === undefined || result.isFetching || !data || (pages.length < targetPages && result.hasNextPage)) return;
    const frame = requestAnimationFrame(() => { restoring.current = true; window.scrollTo({ top: savedY.current!, behavior: 'instant' }); });
    return () => cancelAnimationFrame(frame);
  }, [data, pages.length, targetPages, result.hasNextPage, result.isFetching]);
  // Coordinates only; project data and signed links stay in the RTK Query cache.
  useEffect(() => { const remember = () => rememberCatalogScroll(location.key, window.scrollY); window.addEventListener('scroll', remember, { passive: true }); return () => window.removeEventListener('scroll', remember); }, [location.key]);
  const returnTo = `/embroidery/catalog${params.size ? `?${params}` : ''}`;
  return <div className="embroidery-catalog-results">
    {result.isFetching && <QueryLoading label="Загружаем вышивки…" />}
    {result.error && <QueryError title="Не удалось загрузить каталог" error={result.error} message={embroideryError(result.error)} retry={() => void (data && pages.length < targetPages ? result.fetchNextPage() : result.refetch())} busy={result.isFetching} />}
    {data && <><p className="muted embroidery-total">Найдено: {total}</p>{projects.length ? <div className="embroidery-grid">{projects.map(project => <CatalogProjectCard key={project.id} project={project} returnTo={returnTo} returnKey={location.key} remember={() => rememberCatalogScroll(location.key, window.scrollY)} />)}</div> : !result.error && <div className="workspace-card embroidery-empty"><h2>Вышивки не найдены</h2><p>Попробуйте изменить поиск или фильтры.</p></div>}
    {hasMore && <Button className="embroidery-load-more" variant="outline" disabled={result.isFetching || pages.length < targetPages} onClick={() => setParams(current => { const next = new URLSearchParams(current); next.set('pages', String(visiblePages.length + 1)); return next; }, { preventScrollReset: true, replace: true })}>Показать ещё</Button>}</>}
  </div>;
}
