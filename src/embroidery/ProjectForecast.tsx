import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useEmbroideryProjectForecastQuery } from './api';
import { userTimeZone } from './lifecycle';
import { embroideryError, formatEntryDate, type Project } from './model';
import { formatDecimal } from './diaryModel';
import type { ForecastEstimate } from './analyticsModel';

function Estimate({ title, estimate }: { title: string; estimate: ForecastEstimate }) {
  const reason = estimate.reason;
  const message = reason === 'insufficient_data' ? 'Пока недостаточно данных для прогноза' : reason === 'zero_rate' ? 'По текущим данным темп равен нулю. Дата завершения пока неизвестна.' : reason === 'out_of_range' ? 'Ожидаемый срок выходит за доступный диапазон дат.' : 'Прогноз пока недоступен.';
  return <div><h3>{title}</h3>{reason === null && estimate.date ? <p>Ориентировочно: <time dateTime={estimate.date}>{formatEntryDate(estimate.date)}</time></p> : <p className="muted">{message}</p>}
    {estimate.tempo?.ratePerDay && <p className="field-hint">Темп: {formatDecimal(estimate.tempo.ratePerDay.value)} {estimate.tempo.unit === 'percentagePoints' ? 'п. п.' : 'норм. крестиков'} за {estimate.tempo.dayBasis === 'active' ? 'активный' : 'календарный'} день.</p>}
  </div>;
}
export function ProjectForecast({ project }: { project: Project }) {
  const result = useEmbroideryProjectForecastQuery({ id: project.id, timeZone: userTimeZone() }, { skip: project.status !== 'inProgress' });
  if (project.status !== 'inProgress') return null;
  return <section className="workspace-card embroidery-form-section" aria-label="Прогноз завершения"><h2>Прогноз завершения</h2>
    {result.isLoading && <QueryLoading label="Загружаем прогноз…" />}
    {result.error && <QueryError error={result.error} message={embroideryError(result.error)} retry={() => void result.refetch()} busy={result.isFetching} />}
    {!result.error && result.currentData && <><Estimate title="По темпу текущей вышивки" estimate={result.currentData.project} />{project.trackingMode === 'stitches' && <Estimate title="По общему темпу за последние 30 дней" estimate={result.currentData.user} />}</>}
  </section>;
}
