import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useEmbroideryProjectQuery } from './api';
import { decimalFields, embroideryError, integerFields, statusNames, textFields, type Project } from './model';
import { actionLabel, formatCompletionDate, transitions } from './lifecycle';
import { ProjectCover } from './ProjectCover';
import { ProjectPhotos } from './ProjectPhotos';
import { ProjectEditor } from './ProjectEditor';
import { ProjectProgress } from './ProjectProgress';
import { StatusDialog, type ProjectDialog } from './StatusDialog';
import { StatusHistory } from './StatusHistory';
import { ProjectDiary } from './ProjectDiary';
import { StatisticsPanel } from './StatisticsPanel';
import { ProjectForecast } from './ProjectForecast';
import './embroidery.css';

function ProjectDetails({ project }: { project: Project }) {
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<ProjectDialog | null>(null);
  const actions = transitions[project.status];
  return <>
    <div className="embroidery-project-heading"><div><h1 className="page-title">{project.title}</h1>{project.designer && <p className="muted">{project.designer.name}</p>}{project.article && <p className="field-hint">Артикул: {project.article}</p>}</div><Button variant="outline" disabled={editing || !!dialog} onClick={() => setEditing(true)}>Редактировать</Button></div>
    <div className="embroidery-project-overview">
      <ProjectCover projectId={project.id} title={project.title} />
      <section className="workspace-card embroidery-form-section"><p className="embroidery-status">{statusNames[project.status]}</p><p>{project.visibility === 'public' ? 'Публичный проект — виден в общем каталоге' : 'Личный проект — виден только вам'}</p><p className="field-hint">Личные заметки доступны только владельцу.</p>{project.startedAt && <p>Начало: <time dateTime={project.startedAt}>{formatCompletionDate(project.startedAt)}</time></p>}{project.status === 'completed' && <p>Завершение: {formatCompletionDate(project.completedAt)}</p>}
        {actions.length > 0 && <div className="embroidery-project-actions">{actions.map(target => <Button key={target} disabled={editing || !!dialog} variant={target === 'abandoned' || target === 'paused' ? 'outline' : 'default'} className={target === 'abandoned' ? 'embroidery-danger-action' : undefined} onClick={() => setDialog({ kind: 'transition', target })}>{actionLabel(project.status, target)}</Button>)}</div>}
      </section>
    </div>
    <ProjectPhotos projectId={project.id} />
    {editing ? <ProjectEditor project={project} onClose={() => setEditing(false)} /> : <section className="workspace-card embroidery-form-section" aria-label="Основные сведения"><h2>Основные сведения</h2><dl className="embroidery-characteristics"><div><dt>Учёт прогресса</dt><dd>{project.trackingMode === 'stitches' ? 'По стежкам' : 'В процентах'}</dd></div>
      {[...textFields.filter(([key]) => key !== 'article'), ...integerFields, ...decimalFields].map(([key, label]) => project[key] != null && project[key] !== '' && <div key={key}><dt>{label}</dt><dd>{project[key]}</dd></div>)}
      {project.patternType && <div><dt>Тип схемы</dt><dd>{project.patternType === 'electronic' ? 'Электронная' : 'Бумажная'}</dd></div>}
    </dl>{project.description && <div><h3>Описание</h3><p className="embroidery-prose">{project.description}</p></div>}{project.notes && <div><h3>Личные заметки</h3><p className="embroidery-prose">{project.notes}</p></div>}</section>}
    <ProjectProgress project={project} />
    <ProjectDiary project={project} disabled={editing || !!dialog} />
    <StatisticsPanel projectId={project.id} percentage={project.trackingMode === 'percentage'} />
    <ProjectForecast project={project} />
    <StatusHistory project={project} onAction={setDialog} disabled={editing || !!dialog} />
    {dialog && <StatusDialog project={project} action={dialog} onClose={() => setDialog(null)} />}
  </>;
}
export default function EmbroideryProjectPage() {
  const { id = '' } = useParams();
  const result = useEmbroideryProjectQuery(id);
  const project = result.currentData;
  return <section className="page-section embroidery-page embroidery-project-page"><Link className="muted" to="/embroidery/my">← Мои вышивки</Link>
    {result.isLoading && <QueryLoading label="Загружаем вышивку…" />}
    {result.error && <QueryError error={result.error} message={embroideryError(result.error)} retry={() => void result.refetch()} busy={result.isFetching} />}
    {project && !result.error && <ProjectDetails key={project.id} project={project} />}
  </section>;
}
