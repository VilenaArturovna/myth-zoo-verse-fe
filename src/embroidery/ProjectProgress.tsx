import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useEmbroideryProgressQuery } from './api';
import { embroideryError, formatNormalizedStitches, stitchKinds, stitchLabels, type Project } from './model';
import { userTimeZone } from './lifecycle';

export function ProjectProgress({ project }: { project: Project }) {
  const result = useEmbroideryProgressQuery({ id: project.id, timeZone: userTimeZone() });
  const data = result.error ? undefined : result.currentData?.progress;
  const percentage = project.status === 'completed' ? '100' : data?.percentage?.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') || (data?.percentage === '0' ? '0' : null);
  const completed = project.trackingMode === 'stitches' ? formatNormalizedStitches(data?.normalizedCompleted) : null;
  const planned = project.trackingMode === 'stitches' ? formatNormalizedStitches(data?.normalizedPlanned) : null;
  const remaining = project.trackingMode === 'stitches' ? formatNormalizedStitches(data?.remainingNormalized) : null;
  return <section className="workspace-card embroidery-form-section" aria-label="Прогресс вышивки"><h2>Прогресс</h2>
    {result.isLoading && <QueryLoading label="Загружаем прогресс…" />}
    {result.error && <QueryError error={result.error} message={embroideryError(result.error)} retry={() => void result.refetch()} busy={result.isFetching} />}
    {percentage !== null && <div className="embroidery-card-progress"><p>Готовность: {percentage}%</p><progress aria-label="Готовность вышивки" value={Number(percentage)} max={100} /></div>}
    {data && !result.error && <>{percentage === null && <p className="muted">Готовность неизвестна: общий объём работы не задан полностью.</p>}{completed !== null && <p>Вышито: {completed} норм. крестиков</p>}{planned !== null && <p>Плановый объём: {planned} норм. крестиков</p>}</>}
    {remaining !== null && <p>Осталось: {remaining} норм. крестиков</p>}
    {project.trackingMode === 'stitches' && data?.completedStitches && <dl className="embroidery-characteristics">{stitchKinds.map((kind, index) => { const value = data.completedStitches?.[kind[0].toLowerCase() + kind.slice(1)]; return value != null && <div key={kind}><dt>{stitchLabels[index]}, вышито</dt><dd>{formatNormalizedStitches(value)}</dd></div>; })}</dl>}
    {project.trackingMode === 'stitches' && stitchKinds.some(kind => project[`total${kind}`] != null) && <dl className="embroidery-characteristics">{stitchKinds.map((kind, index) => project[`total${kind}`] != null && <div key={kind}><dt>{stitchLabels[index]}, план</dt><dd>{project[`total${kind}`]}</dd></div>)}</dl>}
  </section>;
}
