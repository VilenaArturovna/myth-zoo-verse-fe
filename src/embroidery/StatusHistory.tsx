import { Button } from '@/components/ui/button';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useEmbroideryStatusEventsQuery } from './api';
import { embroideryError, statusNames, type Project } from './model';
import { formatCompletionDate } from './lifecycle';
import type { ProjectDialog } from './StatusDialog';

export function StatusHistory({ project, onAction, disabled }: { project: Project; onAction: (action: ProjectDialog) => void; disabled: boolean }) {
  const history = useEmbroideryStatusEventsQuery(project.id);
  return <section className="workspace-card embroidery-history" aria-label="История статусов"><h2>История статусов</h2>
    {history.isLoading && <QueryLoading label="Загружаем историю…" />}
    {history.error && <QueryError error={history.error} message={embroideryError(history.error)} retry={() => void history.refetch()} busy={history.isFetching} />}
    {!history.error && history.currentData && <ol>{[...history.currentData].sort((a, b) => a.sequence - b.sequence).map(event => <li key={event.id}>
      <div><p>{event.previousStatus === null ? `Начальное состояние: ${statusNames[event.newStatus]}` : `${statusNames[event.previousStatus]} → ${statusNames[event.newStatus]}`}</p><p className="muted"><time dateTime={event.effectiveDate ?? (event.newStatus === 'completed' ? project.completedAt ?? undefined : undefined)}>{formatCompletionDate(event.effectiveDate ?? (event.newStatus === 'completed' ? project.completedAt : null))}</time></p></div>
      {event.newStatus === 'completed' ? <Button variant="ghost" disabled={disabled} onClick={() => onAction({ kind: 'completionDate', historical: event.sequence === 0 })}>Изменить дату завершения</Button> : <Button variant="ghost" disabled={disabled} onClick={() => onAction({ kind: 'event', event })}>Изменить дату</Button>}
    </li>)}</ol>}
    {!history.error && history.currentData?.length === 0 && <p className="muted">История пока пуста.</p>}
  </section>;
}
