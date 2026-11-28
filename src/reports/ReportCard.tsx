import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCrosses } from '@/lib/format';
import { ReportDates } from './ReportDates';
import { useReportQuery } from './api';
import { reportError, reportPath, reportPresentation } from './model';
import type { ReportSummary } from './types';

export function ReportStatusBadge({ status }: Pick<ReportSummary, 'status'>) {
  return <span className={`report-status status-${status}`}>{reportPresentation(status).label}</span>;
}

export function ReportFacts({ createdAt, submittedAt, approvedAt, reviewerComment }: { createdAt?: string | null; submittedAt?: string | null; approvedAt?: string | null; reviewerComment?: string | null }) {
  return <>
    <ReportDates createdAt={createdAt} submittedAt={submittedAt} approvedAt={approvedAt} />
    {reviewerComment && <div className="rejection-note"><p className="font-medium">Причина последнего отклонения</p><p>{reviewerComment}</p></div>}
  </>;
}

export function ReportCard({ report }: { report: ReportSummary }) {
  // The list DTO has no dates/comments. Detail requests are cached and limited to the visible page.
  const { data, isLoading, error, refetch, isFetching } = useReportQuery(report.id);
  // List refreshes are authoritative for actions; cached detail metadata may be older.
  const current = report;
  const presentation = reportPresentation(current.status);
  return <article className="report-card workspace-card" aria-label={`Отчёт: ${current.codeWord}`}>
    <div className="report-card-top"><div><h2 className="report-word">{current.codeWord}</h2></div><ReportStatusBadge status={current.status} /></div>
    <div className="report-card-body"><p className="metric-value" aria-label={formatCrosses(current.stitchesNormalized)}>{formatCrosses(current.stitchesNormalized)}</p>
      <ReportFacts createdAt={current.createdAt ?? data?.createdAt} submittedAt={current.status === 'draft' ? null : current.submittedAt ?? data?.submittedAt} approvedAt={current.status === 'approved' ? current.approvedAt ?? data?.approvedAt : null} reviewerComment={current.status === 'rejected' ? data?.reviewerComment : null} />
      {isLoading && <p className="field-hint" role="status">Загружаем дату и подробности…</p>}
      {error && <div className="detail-error"><p role="alert" className="field-hint">{reportError(error)} Дата и комментарий недоступны.</p><Button variant="ghost" disabled={isFetching} onClick={() => void refetch()}>{isFetching ? 'Обновляем…' : 'Повторить загрузку подробностей'}</Button></div>}
    </div>
    <div className="report-card-footer"><Button asChild variant={presentation.editable ? 'default' : 'outline'}><Link to={reportPath(current.id)}>{presentation.action}<ArrowRight /></Link></Button></div>
  </article>;
}
