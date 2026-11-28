import { useState } from 'react';
import { Link } from 'react-router';
import { Pin, PinOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StitchInput } from '@/components/ui/stitch-input';
import { usePinEmbroideryProjectMutation } from './api';
import { embroideryError, formatEntryDate, formatNormalizedStitches, statusNames, type ProjectListItem } from './model';

function CardCover({ url, title, onError }: { url: string; title: string; onError?: () => void }) {
  const [failed, setFailed] = useState(false);
  return failed ? <div className="embroidery-cover"><span>{title}</span></div> : <div className="embroidery-cover embroidery-cover-image"><img src={url} alt={`Обложка вышивки «${title}»`} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => { setFailed(true); onError?.(); }} /></div>;
}

export function ProjectCard({ project, onThumbnailError }: { project: ProjectListItem; onThumbnailError?: () => void }) {
  const [patch, mutation] = usePinEmbroideryProjectMutation();
  const [error, setError] = useState('');
  const [position, setPosition] = useState<string | null>(null);
  const progress = project.status === 'completed' ? 100 : project.progressPercent;
  const completedStitches = project.trackingMode === 'stitches' ? formatNormalizedStitches(project.completedNormalizedStitches) : null;
  const lastEntryDate = formatEntryDate(project.lastEntryDate);
  async function pin(isPinned: boolean, pinnedPosition = project.pinnedPosition) {
    setError('');
    try { await patch({ id: project.id, isPinned, pinnedPosition }).unwrap(); setPosition(null); }
    catch (error) { setError(embroideryError(error)); }
  }
  return <article className="embroidery-card">
    <Link to={`/embroidery/projects/${encodeURIComponent(project.id)}`} className="embroidery-card-link">
      {project.coverThumbnailUrl ? <CardCover key={project.coverThumbnailUrl} url={project.coverThumbnailUrl} title={project.title} onError={onThumbnailError} /> : <div className="embroidery-cover"><span>{project.title}</span></div>}
      <div className="embroidery-card-info">
        <span className="embroidery-status">{statusNames[project.status]}{project.isPinned && ' · Закреплена'}</span>
        <h2>{project.title}</h2>
        {project.designer && <p className="muted">{project.designer.name}</p>}
        {project.article && <p className="field-hint">Артикул: {project.article}</p>}
        {progress != null && <div className="embroidery-card-progress"><p>Готовность: {progress}%</p><progress aria-label={`Готовность «${project.title}»`} max={100} value={progress} /></div>}
        {completedStitches !== null && <p className="field-hint">Вышито: {completedStitches} норм. крестиков</p>}
        {lastEntryDate !== null && <p className="field-hint">Последняя запись: <time dateTime={project.lastEntryDate!}>{lastEntryDate}</time></p>}
      </div>
    </Link>
    <div className="embroidery-card-actions"><Button variant="ghost" disabled={mutation.isLoading} onClick={() => void pin(!project.isPinned, project.isPinned ? null : project.pinnedPosition)}>{project.isPinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}{project.isPinned ? 'Открепить' : 'Закрепить'}</Button>
      {project.isPinned && <details><summary>Порядок</summary><label className="field">Позиция в закреплённых<StitchInput value={position ?? String(project.pinnedPosition ?? '')} emptyAsZero={false} onValueChange={setPosition} /></label><p className="field-hint">Меньший номер — выше в списке.</p><Button variant="outline" disabled={mutation.isLoading || position === null || position === '' || Number(position) > 2147483647} onClick={() => void pin(true, Number(position))}>Сохранить порядок</Button></details>}
    </div>{error && <p className="field-error" role="alert">{error}</p>}
  </article>;
}
