import { useState, type FormEvent } from 'react';
import { Check, SkipForward, X, RefreshCw } from 'lucide-react';
import { useReviewQueue } from '@/review/useReviewQueue';
import { ReviewTimer, useReviewTime } from '@/review/ReviewTimer';
import { ReviewPhoto } from '@/review/ReviewPhoto';
import type { ReviewReport } from '@/review/model';
import { ReportDates } from '@/reports/ReportDates';
import { StitchSummary } from '@/reports/StitchSummary';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { QueryLoading } from '@/components/QueryFeedback';

type Queue = ReturnType<typeof useReviewQueue>;
function ReviewFeedback({ queue }: { queue: Queue }) {
  return <>
    {queue.notice && <p className="notice review-feedback" role="status">{queue.notice}</p>}
    {queue.error && <div className="query-error"><p role="alert">{queue.error}</p><Button variant="outline" disabled={queue.busy} onClick={() => void queue.load()}><RefreshCw />Обновить назначение</Button></div>}
    {queue.busy && queue.phase !== 'acting' && <QueryLoading label={queue.phase === 'reconciling' ? 'Уточняем текущее назначение…' : 'Получаем отчёт для проверки…'} />}
  </>;
}
function ReviewPanel({ report, queue }: { report: ReviewReport; queue: Queue }) {
  const seconds = useReviewTime(report.reviewExpiresAt);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [comment, setComment] = useState('');
  const disabled = queue.busy || queue.uncertain || seconds === 0;
  function reject(event: FormEvent) {
    event.preventDefault();
    if (!disabled && comment.trim()) void queue.perform('reject', comment);
  }
  if (seconds === 0) return <div className="notice review-expired" role="status"><p>Время проверки истекло.</p><Button disabled={queue.busy} onClick={() => void queue.load()}>Получить следующий отчёт</Button></div>;
  return <>
    <ReviewFeedback queue={queue} />
    <section className="review-summary workspace-card" aria-label="Кодовое слово и время проверки"><div className="review-code-word"><span className="field-hint">Кодовое слово</span><p>{report.codeWord}</p></div><ReviewTimer seconds={seconds} /></section>
    <div className="review-content">
      <section className="review-stitches workspace-card" aria-labelledby="review-stitches-title"><h2 id="review-stitches-title">Стежки</h2><StitchSummary total={report.stitchesNormalized} values={report} /></section>
      <ReportDates createdAt={report.createdAt} submittedAt={report.submittedAt} showInterval className="workspace-card review-dates" />
      {report.userComment?.trim() && <section className="review-comment workspace-card report-comment"><h2>Комментарий автора</h2><p>{report.userComment}</p></section>}
      <section aria-label="Фотографии отчёта"><div className="photo-grid review-photos">{(['start', 'finish', 'screenshot'] as const).map(type => <ReviewPhoto key={type} report={report} type={type} expired={false} />)}</div></section>
      <section className="review-decisions workspace-card" aria-label="Решение по отчёту"><div className="review-action-buttons"><Button disabled={disabled} onClick={() => void queue.perform('approve')}><Check />Подтвердить</Button><Button variant="outline" disabled={disabled} onClick={() => setRejectOpen(true)}><X />Отклонить</Button><Button variant="ghost" disabled={disabled} onClick={() => void queue.perform('skip')}><SkipForward />Пропустить</Button></div>{queue.phase === 'acting' && <p className="field-hint" role="status">Отправляем решение…</p>}</section>
    </div>
    {rejectOpen && <Dialog title="Отклонить отчёт" busy={queue.busy} onClose={() => setRejectOpen(false)}>
      <form className="form-stack" onSubmit={reject}>
        <div className="field"><label htmlFor="rejection-comment">Причина отклонения</label><textarea id="rejection-comment" autoFocus required className="report-textarea" value={comment} disabled={queue.busy} onChange={event => setComment(event.target.value)} />{comment !== '' && !comment.trim() && <p className="notice error" role="alert">Комментарий не может состоять только из пробелов.</p>}</div>
        {queue.error && <p className="notice error" role="alert">{queue.error}</p>}
        {queue.uncertain && <Button type="button" variant="outline" disabled={queue.busy} onClick={() => void queue.load()}>Обновить назначение</Button>}
        <div className="profile-actions"><Button type="submit" disabled={disabled || !comment.trim()}>{queue.busy ? 'Отправляем…' : 'Отклонить'}</Button><Button type="button" variant="outline" disabled={queue.busy} onClick={() => setRejectOpen(false)}>Отмена</Button></div>
      </form>
    </Dialog>}
  </>;
}
export default function ReviewPage() {
  const queue = useReviewQueue();
  return <section className="page-section review-page"><h1 className="page-title">Проверка отчётов</h1>
    {!queue.assignment && <ReviewFeedback queue={queue} />}
    {queue.phase === 'empty' && queue.assignment === null && <div className="empty-card"><h2>Сейчас нет отчётов для проверки</h2><p>Загляните позже или проверьте очередь ещё раз.</p><Button variant="outline" onClick={() => void queue.load()}><RefreshCw />Проверить очередь</Button></div>}
    {queue.assignment && <ReviewPanel key={queue.assignment.reviewAssignmentId} report={queue.assignment} queue={queue} />}
  </section>;
}
