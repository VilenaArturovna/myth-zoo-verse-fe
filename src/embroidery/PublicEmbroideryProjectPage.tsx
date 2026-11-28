import { Link, useLocation, useParams } from 'react-router';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { usePublicEmbroideryProjectQuery } from './catalogApi';
import { catalogBackState } from './catalogModel';
import { decimalFields, embroideryError, integerFields, statusNames, stitchKinds, stitchLabels, textFields } from './model';
import { formatCompletionDate } from './lifecycle';
import { ProjectCover } from './ProjectCover';
import { ProjectPhotos } from './ProjectPhotos';
import { EmbroideryNav } from './EmbroideryNav';
import './embroidery.css';

export default function PublicEmbroideryProjectPage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const back = catalogBackState(location.state);
  const result = usePublicEmbroideryProjectQuery(id, { refetchOnMountOrArgChange: true, refetchOnFocus: true });
  const project = result.error ? undefined : result.currentData;
  const author = project?.author?.username || project?.author?.firstName;
  const progress = project?.status === 'completed' ? 100 : project?.progressPercentage;
  return <section className="page-section embroidery-page embroidery-project-page"><EmbroideryNav /><Link to={back.url} state={{ catalogRestoreY: back.scrollY }}>← К результатам поиска</Link>
    {result.isFetching && <QueryLoading label="Загружаем вышивку…" />}
    {result.error && <QueryError title="Вышивка недоступна" error={result.error} message={embroideryError(result.error)} retry={() => void result.refetch()} busy={result.isFetching} />}
    {project && <><h1 className="page-title">{project.title}</h1>{author && <p>Автор: {author}</p>}
      <div className="embroidery-project-overview"><ProjectCover projectId={project.id} title={project.title} readOnly publicAccess /><section className="workspace-card embroidery-form-section"><p className="embroidery-status">{statusNames[project.status]}</p>{project.designer && <p>{project.designer.name}</p>}{project.article && <p>Артикул: {project.article}</p>}{progress != null && <div className="embroidery-card-progress"><p>Готовность: {progress}%</p><progress aria-label="Готовность вышивки" max={100} value={progress} /></div>}{project.status === 'completed' && <p>Завершение: {formatCompletionDate(project.completedAt)}</p>}</section></div>
      <section className="workspace-card embroidery-form-section" aria-label="Характеристики вышивки"><h2>Характеристики</h2><dl className="embroidery-characteristics">
        {[...textFields.filter(([key]) => key !== 'article'), ...integerFields, ...decimalFields].map(([key, label]) => project[key] != null && project[key] !== '' && <div key={key}><dt>{label}</dt><dd>{project[key]}</dd></div>)}
        {project.patternType && <div><dt>Тип схемы</dt><dd>{project.patternType === 'electronic' ? 'Электронная' : 'Бумажная'}</dd></div>}
        {project.trackingMode === 'stitches' && stitchKinds.map((kind, index) => project[`total${kind}`] != null && <div key={kind}><dt>{stitchLabels[index]}, план</dt><dd>{project[`total${kind}`]}</dd></div>)}
      </dl>{project.description && <div><h2>Описание</h2><p className="embroidery-prose">{project.description}</p></div>}</section>
      <ProjectPhotos projectId={project.id} readOnly publicAccess />
    </>}
  </section>;
}
