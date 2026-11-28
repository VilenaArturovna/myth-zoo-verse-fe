import { useRef, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/Toast';
import { useCompleteEmbroideryProjectMutation, useCorrectEmbroideryStatusEventMutation, useTransitionEmbroideryProjectMutation, useUpdateEmbroideryProjectMutation } from './api';
import { actionLabel, calendarToday, historyError, userTimeZone, validateDate, type StatusEvent, type TransitionTarget } from './lifecycle';
import type { Project } from './model';

export type ProjectDialog = { kind: 'transition'; target: TransitionTarget | 'completed' } | { kind: 'event'; event: StatusEvent } | { kind: 'completionDate'; historical: boolean };
export function StatusDialog({ project, action, onClose }: { project: Project; action: ProjectDialog; onClose: () => void }) {
  const isCompletionDate = action.kind === 'completionDate';
  const initialDate = action.kind === 'event' ? action.event.effectiveDate : isCompletionDate ? project.completedAt : calendarToday();
  const [date, setDate] = useState(initialDate ?? '');
  const [precision, setPrecision] = useState<'day' | 'month' | 'year'>(initialDate?.length === 4 ? 'year' : initialDate?.length === 7 ? 'month' : 'day');
  const [error, setError] = useState('');
  const pending = useRef(false);
  const [transition, transitioning] = useTransitionEmbroideryProjectMutation();
  const [complete, completing] = useCompleteEmbroideryProjectMutation();
  const [correct, correcting] = useCorrectEmbroideryStatusEventMutation();
  const [update, updating] = useUpdateEmbroideryProjectMutation();
  const busy = transitioning.isLoading || completing.isLoading || correcting.isLoading || updating.isLoading;
  const title = action.kind === 'event' ? 'Изменить дату перехода' : isCompletionDate ? 'Изменить дату завершения' : actionLabel(project.status, action.target);
  const historical = isCompletionDate && action.historical;
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending.current) return; setError('');
    try { validateDate(date, historical ? precision : 'day', historical); } catch (error) { setError((error as Error).message); return; }
    pending.current = true;
    const input = { effectiveDate: date, timeZone: userTimeZone() };
    try {
      if (action.kind === 'event') await correct({ id: project.id, eventId: action.event.id, input }).unwrap();
      else if (action.kind === 'completionDate') await update({ id: project.id, changes: { completedAt: date || null, timeZone: input.timeZone } }).unwrap();
      else if (action.target === 'completed') await complete({ id: project.id, input }).unwrap();
      else await transition({ id: project.id, input: { ...input, status: action.target } }).unwrap();
      toast(action.kind === 'transition' ? 'Статус вышивки обновлён.' : 'Дата сохранена.'); onClose();
    } catch (error) { setError(historyError(error)); }
    finally { pending.current = false; }
  }
  return <Dialog title={title} onClose={onClose} busy={busy} className="embroidery-status-dialog">
    <form aria-label={title} onSubmit={event => void submit(event)} noValidate>
      {action.kind === 'transition' && <p className={action.target === 'completed' ? 'embroidery-terminal-note' : ''}>{action.target === 'completed'
        ? 'Завершение необратимо. После завершения редактирование дневника будет недоступно. Фактические количества стежков сохранятся; финальный отчёт не создаётся.'
        : action.target === 'paused' ? 'Временная остановка работы. Позже вышивку можно возобновить. Прогресс и фотографии сохранятся.'
        : action.target === 'abandoned' ? 'Работа отложена без планируемого продолжения. Её можно будет возобновить; прогресс и фотографии сохранятся.'
        : project.status === 'planned' ? 'Укажите дату фактического начала вышивки. Это будет исходная дата начала работы.'
        : 'Работа продолжится с выбранной даты. Исходная дата начала вышивки сохранится.'}</p>}
      {action.kind === 'event' && <p>Изменится только фактическая дата этого события. Сервер проверит хронологию и даты дневниковых записей.</p>}
      {isCompletionDate && <p>{historical ? 'Для исторической работы можно указать точную или приблизительную дату либо оставить её неизвестной.' : 'Для вышивки, завершённой переходом, требуется точная фактическая дата.'}</p>}
      <fieldset disabled={busy} className="embroidery-form-fieldset">
        {historical && <div className="field"><label htmlFor="completion-precision">Точность даты</label><select id="completion-precision" value={precision} onChange={event => { setPrecision(event.target.value as typeof precision); setDate(''); }}><option value="day">Точная дата</option><option value="month">Месяц и год</option><option value="year">Только год</option></select></div>}
        <div className="field"><label htmlFor="effective-date">{isCompletionDate ? 'Дата завершения' : action.kind === 'transition' && project.status === 'planned' ? 'Дата начала вышивки' : 'Фактическая дата'}</label>
          <Input id="effective-date" type={historical && precision === 'year' ? 'text' : historical && precision === 'month' ? 'month' : 'date'} inputMode={historical && precision === 'year' ? 'numeric' : undefined} maxLength={historical && precision === 'year' ? 4 : undefined} max={calendarToday().slice(0, historical && precision === 'month' ? 7 : 10)} value={date} onChange={event => setDate(event.target.value)} />
        </div>
      </fieldset>
      {error && <p className="query-error" role="alert">{error}</p>}
      <div className="embroidery-dialog-actions"><Button type="submit" className={action.kind === 'transition' && action.target === 'completed' ? 'embroidery-danger-action' : undefined} disabled={busy}>{busy ? 'Сохраняем…' : action.kind === 'transition' ? 'Подтвердить' : 'Сохранить дату'}</Button><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Отмена</Button></div>
    </form>
  </Dialog>;
}
