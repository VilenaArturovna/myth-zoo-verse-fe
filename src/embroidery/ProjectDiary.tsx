import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useEmbroideryEntriesQuery } from './api';
import { formatDecimal, formatDuration, groupEntries, type Entry } from './diaryModel';
import { EntryDialog } from './EntryDialog';
import { embroideryError, formatEntryDate, stitchKinds, stitchLabels, type Project } from './model';

export function ProjectDiary({ project, disabled = false }: { project: Project; disabled?: boolean }) {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<{ entry?: Entry; remove?: boolean } | null>(null);
  const result = useEmbroideryEntriesQuery({ id: project.id, page });
  const data = result.error ? undefined : result.currentData;
  const writable = project.status === 'inProgress';
  return <section className="workspace-card embroidery-diary" aria-label="Дневник вышивки"><div className="embroidery-section-heading"><h2>Дневник вышивки</h2>{writable && <Button disabled={disabled} onClick={() => setAction({})}>Добавить запись</Button>}</div>
    {!writable && <p className="field-hint">{project.status === 'completed' ? 'Вышивка завершена. Дневник доступен только для просмотра.' : 'Дневник доступен для просмотра. Добавлять и изменять записи можно только у вышивки в процессе.'}</p>}
    {result.isFetching && <QueryLoading label="Загружаем дневник…" />}
    {result.error && <QueryError error={result.error} message={embroideryError(result.error)} retry={() => void result.refetch()} busy={result.isFetching} />}
    {data && (data.data.length ? groupEntries(data.data).map(([day, entries]) => <section key={day} className="embroidery-day" aria-label={`Записи за ${formatEntryDate(day)}`}><h3><time dateTime={day}>{formatEntryDate(day)}</time></h3><ul>{entries.map(entry => <li key={entry.id} className="embroidery-entry">
      <div>{project.trackingMode === 'percentage' ? <p>Прирост: +{formatDecimal(entry.deltaPercentage)} п. п.</p> : <ul className="embroidery-stitch-list">{stitchKinds.map((kind, index) => <li key={kind}>{stitchLabels[index]}: {entry[`delta${kind}`] ?? 0}</li>)}</ul>}<p className="field-hint">Время: {formatDuration(entry.minutes)}</p></div>
      {writable && <div className="embroidery-entry-actions"><Button variant="ghost" disabled={disabled} onClick={() => setAction({ entry })}>Редактировать запись</Button><Button variant="ghost" disabled={disabled} className="embroidery-danger-action" onClick={() => setAction({ entry, remove: true })}>Удалить</Button></div>}
    </li>)}</ul></section>) : <p className="muted">Записей пока нет.</p>)}
    {data && (data.total > data.limit || page > 1) && <nav className="embroidery-pagination" aria-label="Страницы дневника"><Button variant="outline" disabled={page === 1 || result.isFetching} onClick={() => setPage(page - 1)}>Назад</Button><span>Страница {page}</span><Button variant="outline" disabled={page * data.limit >= data.total || result.isFetching} onClick={() => setPage(page + 1)}>Далее</Button></nav>}
    {action && writable && <EntryDialog project={project} entry={action.entry} remove={action.remove} onClose={() => setAction(null)} />}
  </section>;
}
