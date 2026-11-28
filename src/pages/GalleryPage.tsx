import { useEffect, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QueryError } from '@/components/QueryFeedback';
import { useGalleryQuery } from '@/gallery/api';
import { GalleryCard } from '@/gallery/GalleryCard';
import { galleryError, galleryPage, GALLERY_FRESH_SECONDS, MAX_GALLERY_PAGE } from '@/gallery/model';

export function GallerySkeleton() {
  return <div role="status" aria-label="Загружаем отчёты" className="gallery-grid">{[0, 1, 2].map(index => <div key={index} className="workspace-card" aria-hidden="true"><div className="gallery-photo-skeleton" /></div>)}</div>;
}
export default function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const authorId = params.get('authorId') || undefined;
  const previousAuthor = useRef(authorId);
  const requestedPage = previousAuthor.current !== authorId ? 1 : galleryPage(params.get('page'));
  useEffect(() => {
    if (previousAuthor.current !== authorId) { previousAuthor.current = authorId; const next = new URLSearchParams(params); next.delete('page'); setParams(next, { replace: true }); }
  }, [authorId, params, setParams]);
  const filter = { page: requestedPage, ...(authorId ? { authorId } : {}) };
  const { currentData: data, isLoading, isFetching, error, refetch, fulfilledTimeStamp } = useGalleryQuery(filter, { refetchOnMountOrArgChange: GALLERY_FRESH_SECONDS });
  const displayFilter = useMemo(() => ({ page: data?.page ?? requestedPage, ...(authorId ? { authorId } : {}) }), [data?.page, requestedPage, authorId]);
  const author = authorId ? data?.data.find(report => report.authorId === authorId)?.authorUsername : null;
  const pages = data ? Math.min(MAX_GALLERY_PAGE, Math.max(1, Math.ceil(data.total / data.limit))) : 1;
  function changePage(page: number) { const next = new URLSearchParams(params); if (page === 1) next.delete('page'); else next.set('page', String(page)); setParams(next); }
  return <section className="page-section gallery-page"><div className="page-heading gallery-heading"><h1 className="page-title">{author ? `Все отчёты @${author}` : 'Все отчёты'}</h1>
    <Button variant="ghost" aria-label="Обновить отчёты" title="Обновить отчёты" disabled={isFetching} onClick={() => void refetch()}><RefreshCw /></Button>
    {authorId && <Button variant="ghost" onClick={() => setParams({})}>Сбросить фильтр</Button>}
  </div>
    {error ? <QueryError title="Не удалось открыть отчёты" error={error} message={galleryError(error)} retry={() => void refetch()} busy={isFetching} /> : isLoading || !data ? <GallerySkeleton /> : <>
      {data.data.length === 0 ? <div className="gallery-empty"><p>{data.total === 0 ? 'Пока нет подтверждённых отчётов' : 'На этой странице нет доступных работ'}</p>{requestedPage > 1 && <Button variant="outline" onClick={() => changePage(1)}>На первую страницу</Button>}</div>
        : <div className="gallery-grid" aria-busy={isFetching}>{data.data.map((report, index) => <GalleryCard key={report.id} report={report} filter={displayFilter} receivedAt={fulfilledTimeStamp} eager={index < 2} />)}</div>}
      {(data.page > 1 || pages > 1) && <nav className="report-pagination gallery-pagination" aria-label="Страницы всех отчётов"><Button variant="outline" aria-label="Предыдущая страница всех отчётов" disabled={isFetching || data.page <= 1} onClick={() => changePage(data.page - 1)}><ChevronLeft />Назад</Button><span aria-live="polite">Страница {data.page}{data.page <= pages ? ` из ${pages}` : ''}</span><Button variant="outline" aria-label="Следующая страница всех отчётов" disabled={isFetching || data.page >= pages} onClick={() => changePage(data.page + 1)}>Далее<ChevronRight /></Button></nav>}
    </>}
  </section>;
}
