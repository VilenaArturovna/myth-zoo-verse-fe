import { useState } from 'react';
import { RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMyReportsQuery } from '@/reports/api';
import { api } from '@/app/api';
import { useAppDispatch } from '@/app/hooks';
import { ReportCard } from '@/reports/ReportCard';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { Button } from '@/components/ui/button';

const PAGE_SIZE = 10;
export default function ReportsPage() {
  const { data, isLoading, error, refetch, isFetching } = useMyReportsQuery();
  const [page, setPage] = useState(1);
  const dispatch = useAppDispatch();
  function reload() {
    dispatch(api.util.invalidateTags(['Report']));
    void refetch();
  }
  const pageCount = Math.max(1, Math.ceil((data?.length ?? 0) / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = data?.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  return <section className="page-section my-reports-page"><div className="page-heading"><h1 className="page-title">Мои отчёты</h1><Button variant="ghost" aria-label="Обновить отчёты" title="Обновить отчёты" disabled={isFetching} onClick={reload}><RefreshCw aria-hidden="true" /></Button></div>
    {isLoading ? <QueryLoading label="Загружаем ваши отчёты…" /> : error ? <QueryError error={error} title="Не удалось загрузить отчёты" retry={() => void refetch()} busy={isFetching} /> : data && <>
      {data.length === 0 ? <p className="muted reports-empty">Пока нет отчётов.</p> : <><p className="reports-count muted">Доступно отчётов: {data.length}</p><div className="reports-grid">{visible?.map(report => <ReportCard key={report.id} report={report} />)}</div>
        {pageCount > 1 && <nav className="report-pagination" aria-label="Страницы моих отчётов"><Button variant="outline" aria-label="Предыдущая страница отчётов" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft />Назад</Button><span aria-live="polite">{currentPage} из {pageCount}</span><Button variant="outline" aria-label="Следующая страница отчётов" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Далее<ChevronRight /></Button><p className="field-hint">По {PAGE_SIZE} отчётов из загруженного списка</p></nav>}
      </>}
    </>}
  </section>;
}
