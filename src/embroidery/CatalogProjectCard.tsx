import { Link } from 'react-router';
import { statusNames } from './model';
import { formatCompletionDate } from './lifecycle';
import type { PublicProject } from './catalogModel';

export function CatalogProjectCard({ project, returnTo, returnKey, remember }: { project: PublicProject; returnTo: string; returnKey: string; remember: () => void }) {
  const progress = project.status === 'completed' ? 100 : project.progressPercentage;
  const author = project.author?.username || project.author?.firstName;
  return <article className="embroidery-card"><Link className="embroidery-card-link" to={`/embroidery/catalog/${encodeURIComponent(project.id)}`} state={{ catalogReturn: { url: returnTo, key: returnKey } }} onClick={remember}>
    <div className="embroidery-cover"><span>{project.title}</span></div>
    <div className="embroidery-card-info"><span className="embroidery-status">{statusNames[project.status]}</span><h2>{project.title}</h2>{project.designer && <p>{project.designer.name}</p>}{project.article && <p className="field-hint">Артикул: {project.article}</p>}{author && <p className="field-hint">Автор: {author}</p>}{progress != null && <p>Готовность: {progress}%</p>}{project.status === 'completed' && project.completedAt && <p className="field-hint">Завершение: {formatCompletionDate(project.completedAt)}</p>}</div>
  </Link></article>;
}
