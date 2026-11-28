import { PhotoField } from './PhotoField';
import { CodeWord } from './CodeWord';
import { ReportFacts } from './ReportCard';
import { StitchSummary } from './StitchSummary';
import type { ReportDetail } from './types';

export function ReportReadOnly({ report }: { report: ReportDetail }) {
  return <div className="report-editor">
    <CodeWord word={report.codeWord} copyable={false} />
    <section className="editor-section workspace-card" aria-label="Стежки"><h2>Вышито</h2><StitchSummary total={report.stitchesNormalized} values={report} /><ReportFacts createdAt={report.createdAt} submittedAt={report.submittedAt} approvedAt={report.status === 'approved' ? report.approvedAt : null} reviewerComment={report.status === 'rejected' ? report.reviewerComment : null} /></section>
    <section className="editor-section workspace-card"><h2>Фотографии</h2><div className="photo-grid">{(['start', 'finish', 'screenshot'] as const).map(type => <PhotoField key={type} report={report} type={type} editable={false} />)}</div></section>
    {report.userComment && <section className="editor-section workspace-card report-comment"><h2>Ваш комментарий</h2><p>{report.userComment}</p></section>}
    <p className="notice">{['pending', 'inReview'].includes(report.status) ? 'Отчёт ожидает проверки. Изменение отправленного отчёта недоступно.' : 'Отчёт доступен только для просмотра.'}</p>
  </div>;
}
