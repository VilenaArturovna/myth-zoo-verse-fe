import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useEmbroideryProjectStatisticsQuery, useMyEmbroideryStatisticsQuery, useEmbroideryProgressQuery } from './api';
import { calendarToday, userTimeZone, validateDate } from './lifecycle';
import { embroideryError, formatEntryDate, formatNormalizedStitches } from './model';
import { formatDecimal, formatDuration } from './diaryModel';
import type { StatisticsParams } from './analyticsModel';

export function StatisticsPanel({ projectId, percentage = false }: { projectId?: string; percentage?: boolean }) {
  const [params, setParams] = useState<StatisticsParams>({ period: 'month', date: calendarToday(), groupBy: 'day', timeZone: userTimeZone() });
  const [draft, setDraft] = useState({ period: 'month', date: calendarToday(), from: calendarToday(), to: calendarToday(), groupBy: 'day' });
  const [error, setError] = useState('');
  const project = useEmbroideryProjectStatisticsQuery({ id: projectId ?? '', params }, { skip: !projectId });
  const mine = useMyEmbroideryStatisticsQuery(params, { skip: !!projectId });
  const progress = useEmbroideryProgressQuery({ id: projectId ?? '', timeZone: userTimeZone() }, { skip: !projectId });
  const totals = progress.error ? undefined : progress.currentData?.progress;
  const result = projectId ? project : mine;
  const data = result.error ? undefined : result.currentData;
  function apply(event: FormEvent) {
    event.preventDefault(); setError('');
    try {
      if (draft.period === 'range') { validateDate(draft.from); validateDate(draft.to); if (draft.from > draft.to) throw new Error('Начало диапазона позже окончания.'); }
      else validateDate(draft.date);
      setParams({ period: draft.period as StatisticsParams['period'], groupBy: draft.groupBy as StatisticsParams['groupBy'], timeZone: userTimeZone(), ...(draft.period === 'range' ? { from: draft.from, to: draft.to } : { date: draft.date }) });
    } catch (error) { setError((error as Error).message); }
  }
  return <section className="workspace-card embroidery-statistics" aria-label="Статистика"><h2>Статистика</h2>
    {totals?.time && <div className="embroidery-statistics-totals"><h3>За всё время</h3><dl className="embroidery-characteristics">
      {!percentage && <div><dt>Всего нормализованных крестиков</dt><dd>{formatNormalizedStitches(totals.normalizedCompleted) ?? 'Нет данных'}</dd></div>}
      <div><dt>Всего учтённого времени</dt><dd>{formatDuration(totals.time.recordedMinutes)}</dd></div>
      <div><dt>Всего дневниковых записей</dt><dd>{formatNormalizedStitches(totals.entryCount) ?? 'Нет данных'}</dd></div>
      {!percentage && <div><dt>Скорость за всё время, норм. крестиков в час</dt><dd>{formatDecimal(totals.hourlySpeed?.rate?.value)}</dd></div>}
    </dl></div>}
    <form aria-label="Период статистики" className="embroidery-statistics-filters" onSubmit={apply} noValidate>
      <label className="field">Период<select value={draft.period} onChange={event => setDraft(current => ({ ...current, period: event.target.value }))}><option value="week">Неделя</option><option value="month">Месяц</option><option value="range">Произвольный диапазон</option></select></label>
      {draft.period === 'range' ? <><label className="field">С<Input type="date" value={draft.from} onChange={event => setDraft(current => ({ ...current, from: event.target.value }))} /></label><label className="field">По<Input type="date" value={draft.to} onChange={event => setDraft(current => ({ ...current, to: event.target.value }))} /></label></> : <label className="field">Дата внутри периода<Input type="date" value={draft.date} onChange={event => setDraft(current => ({ ...current, date: event.target.value }))} /></label>}
      <label className="field">Динамика<select value={draft.groupBy} onChange={event => setDraft(current => ({ ...current, groupBy: event.target.value }))}><option value="day">По дням</option><option value="week">По неделям</option><option value="month">По месяцам</option></select></label><Button type="submit" variant="outline">Показать</Button>
    </form>
    {error && <p role="alert" className="notice error">{error}</p>}
    {result.isFetching && <QueryLoading label="Загружаем статистику…" />}
    {result.error && <QueryError error={result.error} message={embroideryError(result.error)} retry={() => void result.refetch()} busy={result.isFetching} />}
    {data && <><p className="field-hint">{formatEntryDate(data.period.from)} — {formatEntryDate(data.period.to)}. По дневниковым записям за период, без начального прогресса.</p><dl className="embroidery-characteristics">
      {!percentage && <div><dt>Нормализованные крестики</dt><dd>{formatNormalizedStitches(data.summary.normalizedStitches) ?? 'Нет данных'}</dd></div>}
      {percentage && <div><dt>Прирост готовности за период</dt><dd>{formatDecimal(data.summary.percentageDelta)} п. п.</dd></div>}
      <div><dt>Количество записей</dt><dd>{formatNormalizedStitches(data.summary.entryCount) ?? 'Нет данных'}</dd></div>
      <div><dt>Учтённое время</dt><dd>{formatDuration(data.summary.time.recordedMinutes)}</dd></div>
      {!percentage && <div><dt>Скорость, норм. крестиков в час</dt><dd>{formatDecimal(data.summary.hourlySpeed.rate?.value)}</dd></div>}
      <div><dt>{projectId ? 'Средний темп за календарный день' : 'Средний темп за последние 30 календарных дней'}</dt><dd>{data.tempo30?.ratePerDay ? `${formatDecimal(data.tempo30.ratePerDay.value)} норм. крестиков в день` : 'Нет данных'}</dd></div>
    </dl>
    {data.summary.time.entriesWithoutTime !== '0' && <p className="field-hint">Время указано не во всех записях. Без времени: {formatNormalizedStitches(data.summary.time.entriesWithoutTime)}.</p>}
    {!data.summary.hasEntries && <p className="muted">За выбранный период записей нет.</p>}
    {data.buckets.length > 0 && <details><summary>Динамика</summary><ul className="embroidery-statistic-buckets">{data.buckets.map(bucket => <li key={bucket.periodStart}><time dateTime={bucket.periodStart}>{formatEntryDate(bucket.periodStart)}</time><span>{percentage ? `${formatDecimal(bucket.percentageDelta)} п. п.` : `${formatNormalizedStitches(bucket.normalizedStitches) ?? 'Нет данных'} норм. крестиков`}</span><span>{formatDuration(bucket.time.recordedMinutes)}</span></li>)}</ul></details>}
    </>}
  </section>;
}
