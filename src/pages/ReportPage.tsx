import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { useMyReportsQuery, useReportQuery } from '@/reports/api';
import { reportPath, reportPresentation, summarizeReports } from '@/reports/model';
import { ReportStatusBadge } from '@/reports/ReportCard';
import { ReportEditor } from '@/reports/ReportEditor';
import { ReportReadOnly } from '@/reports/ReportReadOnly';
import type { ReportDetail } from '@/reports/types';
import { toast } from '@/components/Toast';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';

function ReportWorkspace({ report }: { report: ReportDetail }) {
  const [submitted, setSubmitted] = useState<ReportDetail | null>(null);
  useEffect(() => { if (submitted && report.status === submitted.status) setSubmitted(null); }, [report.status, submitted]);
  const current = submitted ?? report;
  return <section className="page-section report-workspace"><Link className="text-link text-sm" to="/reports">← Мои отчёты</Link><div className="page-heading mt-4"><h1 className="page-title">{current.status === 'draft' ? 'Ваш черновик' : current.status === 'rejected' ? 'Исправление отчёта' : 'Просмотр отчёта'}</h1><ReportStatusBadge status={current.status} /></div>
    {reportPresentation(current.status).editable ? <ReportEditor report={current} onSubmitted={result => { setSubmitted(result); toast('Отчёт отправлен на проверку'); }} /> : <ReportReadOnly report={current} />}
  </section>;
}

export default function ReportPage() {
  const { id = '' } = useParams();
  const { data, isLoading, error, refetch, isFetching } = useReportQuery(id, { skip: !id });
  if (isLoading) return <QueryLoading label="Загружаем отчёт…" />;
  if (!data) return <section className="page-section"><h1 className="page-title">Просмотр отчёта</h1><QueryError error={error} retry={() => void refetch()} busy={isFetching} /><Link className="text-link" to="/reports">Вернуться к моим отчётам</Link></section>;
  return <ReportWorkspace key={id} report={data} />;
}

export function NewReportPage() {
  const { data, isLoading, error, refetch, isFetching } = useMyReportsQuery(undefined, { refetchOnMountOrArgChange: true });
  const draft = data ? summarizeReports(data).draft : undefined;
  if (draft) return <Navigate to={reportPath(draft.id)} replace />;
  if (isLoading || isFetching) return <QueryLoading label="Проверяем текущий черновик…" />;
  if (error || !data) return <section className="page-section"><QueryError title="Не удалось проверить текущий черновик" error={error} retry={() => void refetch()} busy={isFetching} /></section>;
  return <Navigate to="/" replace />;
}
