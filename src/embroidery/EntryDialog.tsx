import { useRef, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { StitchInput } from '@/components/ui/stitch-input';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/Toast';
import { useCreateEmbroideryEntryMutation, useDeleteEmbroideryEntryMutation, useEmbroideryProgressQuery, useEmbroideryStatusEventsQuery, useUpdateEmbroideryEntryMutation } from './api';
import { activeEntryDay, entryPayload, entryValues, type Entry } from './diaryModel';
import { calendarToday, userTimeZone } from './lifecycle';
import { embroideryError, formatEntryDate, stitchKinds, stitchLabels, type Project } from './model';

export function EntryDialog({ project, entry, remove = false, onClose }: { project: Project; entry?: Entry; remove?: boolean; onClose: () => void }) {
  const [original] = useState(entry);
  const [values, setValues] = useState(() => entryValues(entry));
  const [error, setError] = useState('');
  const pending = useRef(false);
  const history = useEmbroideryStatusEventsQuery(project.id);
  const progress = useEmbroideryProgressQuery({ id: project.id, timeZone: userTimeZone() });
  const [create, creation] = useCreateEmbroideryEntryMutation();
  const [update, updating] = useUpdateEmbroideryEntryMutation();
  const [deleteEntry, deleting] = useDeleteEmbroideryEntryMutation();
  const busy = creation.isLoading || updating.isLoading || deleting.isLoading;
  const title = remove ? 'Удалить запись' : entry ? 'Изменить запись' : 'Добавить запись';
  const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));
  const active = activeEntryDay(project, history.error || history.isFetching ? undefined : history.currentData, values.reportDate);
  let invalid = active === null ? 'История статусов ещё не проверена. Дождитесь загрузки или обновите историю.' : active === false ? 'Дата попадает вне периода работы над вышивкой. Выберите другой день.' : '';
  try { entryPayload(values, project.trackingMode, original, progress.error ? null : progress.currentData?.progress.percentage); } catch (issue) { invalid = (issue as Error).message; }
  const allowed = project.status === 'inProgress' && (remove || !invalid);
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending.current || !allowed) return; setError(''); pending.current = true;
    try {
      if (remove && original) await deleteEntry({ id: project.id, entryId: original.id, timeZone: userTimeZone() }).unwrap();
      else {
        const input = entryPayload(values, project.trackingMode, original, progress.error ? null : progress.currentData?.progress.percentage);
        if (original && Object.keys(input).length === 1) { onClose(); return; }
        if (original) await update({ id: project.id, entryId: original.id, input }).unwrap();
        else await create({ id: project.id, input }).unwrap();
      }
      toast(remove ? 'Запись удалена.' : 'Запись сохранена.'); onClose();
    } catch (issue) { setError(issue instanceof Error && !('status' in issue) && issue.message !== 'API request failed' ? issue.message : embroideryError(issue)); }
    finally { pending.current = false; }
  }
  return <Dialog title={title} busy={busy} onClose={onClose} className="embroidery-entry-dialog">
    <form aria-label={title} onSubmit={event => void submit(event)} noValidate>
      {remove ? <p>Запись за {formatEntryDate(original?.reportDate)} будет удалена. Работа из этой записи перестанет учитываться. Остальные записи и фотографии останутся без изменений.</p> : <>
        <p className="field-hint">Укажите выполненную работу за эту запись, а не накопленный итог.</p>
        <fieldset disabled={busy} className="embroidery-form-fieldset">
          <div className="field"><label htmlFor="entry-date">Дата записи</label><Input id="entry-date" type="date" max={calendarToday()} value={values.reportDate} onChange={event => set('reportDate', event.target.value)} /></div>
          {project.trackingMode === 'stitches' ? <div className="embroidery-fields">{stitchKinds.map((kind, index) => <div className="field" key={kind}><label htmlFor={`entry-${kind}`}>{stitchLabels[index]}</label><StitchInput id={`entry-${kind}`} value={values[`delta${kind}`]} emptyAsZero={false} onValueChange={value => set(`delta${kind}`, value)} /></div>)}</div> : <div className="field"><label htmlFor="entry-percentage">Прирост готовности, п. п.</label><Input id="entry-percentage" inputMode="decimal" maxLength={10} value={values.deltaPercentage} onChange={event => set('deltaPercentage', event.target.value.replace(',', '.'))} /><p className="field-hint">Например, +4 п. п. к готовности 35% даст 39%. Допустимо до 4 знаков после точки.</p></div>}
          <div className="embroidery-fields">{[['hours', 'Часы'], ['minutes', 'Минуты']].map(([key, label]) => <div className="field" key={key}><label htmlFor={`entry-${key}`}>{label}</label><StitchInput id={`entry-${key}`} value={values[key]} emptyAsZero={false} onValueChange={value => set(key, value)} /></div>)}</div>
          <p className="field-hint">Пустое время — не указано. Введённый ноль — явное нулевое время.</p>
        </fieldset>
        {invalid && <p role="status" className="field-hint">{invalid}</p>}
      </>}
      {error && <p role="alert" className="notice error">{error}</p>}
      <div className="embroidery-dialog-actions"><Button type="submit" disabled={busy || !allowed} className={remove ? 'embroidery-danger-action' : undefined}>{busy ? 'Сохраняем…' : remove ? 'Удалить запись' : 'Сохранить запись'}</Button><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Отмена</Button></div>
    </form>
  </Dialog>;
}
