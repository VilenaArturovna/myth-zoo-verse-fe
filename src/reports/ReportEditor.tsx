import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Send, RefreshCw } from 'lucide-react';
import { useSubmitReportMutation, useUpdateReportMutation } from './api';
import { emptyPhoto, mutationError, normalizeStitches, parseContent, stitchFields, type PhotoState, type PhotoType } from './editorModel';
import { useReportAutosave } from './useReportAutosave';
import { PhotoField } from './PhotoField';
import { CodeWord } from './CodeWord';
import { UnsavedChanges } from './UnsavedChanges';
import type { ReportDetail } from './types';
import { StitchInput } from '@/components/ui/stitch-input';
import { Button } from '@/components/ui/button';
import { formatNumber, pluralizeRu } from '@/lib/format';

export function ReportEditor({ report, onSubmitted }: { report: ReportDetail; onSubmitted: (report: ReportDetail) => void }) {
  const [update] = useUpdateReportMutation();
  const [submit] = useSubmitReportMutation();
  const autosave = useReportAutosave(report, content => update({ id: report.id, content }).unwrap());
  const [photos, setPhotos] = useState<Record<PhotoType, PhotoState>>({ start: emptyPhoto, finish: emptyPhoto, screenshot: emptyPhoto });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const locked = useRef(false);
  const photosRef = useRef(photos); photosRef.current = photos;
  const photoState = useCallback((type: PhotoType, state: PhotoState) => {
    setPhotos(previous => ({ ...previous, [type]: state }));
  }, []);
  const content = parseContent(autosave.form);
  const normalized = content ? normalizeStitches(content) : null;
  const uploading = Object.values(photos).some(photo => photo.busy);
  const unsavedPhoto = Object.values(photos).some(photo => photo.unsaved);
  const requirements: string[] = [];
  if (!photos.start.uploaded) requirements.push('Загрузите стартовое фото.');
  if (!photos.finish.uploaded) requirements.push('Загрузите финишное фото.');
  if (!content) requirements.push('Введите неотрицательные целые числа в допустимом диапазоне.');
  else if (normalized! < 100) requirements.push('Минимум для отправки — 100 крестиков.');
  if (uploading) requirements.push('Дождитесь загрузки фотографий.');
  if (unsavedPhoto) requirements.push('Завершите загрузку выбранной фотографии или отмените её выбор.');
  if (autosave.status === 'error') requirements.push('Повторите сохранение после ошибки.');

  async function send(event: FormEvent) {
    event.preventDefault();
    if (locked.current || Object.values(photosRef.current).some(photo => photo.busy || photo.unsaved)) return;
    locked.current = true; setSubmitting(true); setSubmitError('');
    try {
      await autosave.flush();
      const latest = autosave.getContent();
      if (!latest || normalizeStitches(latest) < 100 || !photosRef.current.start.uploaded || !photosRef.current.finish.uploaded) {
        setSubmitError('Заполните обязательные поля и загрузите обе фотографии.'); return;
      }
      const result = await submit(report.id).unwrap();
      onSubmitted(result);
    } catch (failure) { setSubmitError(mutationError(failure, 'submit')); }
    finally { locked.current = false; setSubmitting(false); }
  }
  return <form className="report-editor" aria-label="Редактор отчёта" onSubmit={event => void send(event)}>
    <UnsavedChanges when={autosave.dirty || autosave.status === 'saving' || uploading || unsavedPhoto || submitting} />
    <CodeWord word={report.codeWord} copyable={report.status === 'draft'} />
    {report.status === 'rejected' && report.reviewerComment && <div className="rejection-note"><h2>Отчёт отклонён</h2><p>{report.reviewerComment}</p></div>}
    <section className="editor-section workspace-card" aria-labelledby="report-photos-title"><h2 id="report-photos-title">Фотографии</h2><div className="photo-grid editor-photos">{(['start', 'finish', 'screenshot'] as const).map(type => <PhotoField key={type} report={report} type={type} editable compact disabled={submitting} onState={photoState} />)}</div></section>
    <section className="editor-section workspace-card" aria-labelledby="report-stitches-title"><h2 id="report-stitches-title">Стежки</h2><fieldset disabled={submitting} className="stitch-grid">{stitchFields.map(({ name, label }) => <div className="field" key={name}><label htmlFor={`stitches-${name}`}>{label}</label><StitchInput id={`stitches-${name}`} name={name} inputMode="numeric" type="text" pattern="[0-9]*" value={autosave.form[name]} onValueChange={value => autosave.change(name, value)} aria-invalid={autosave.form[name] !== '' && (!/^\d+$/.test(autosave.form[name]) || !Number.isSafeInteger(Number(autosave.form[name])))} /></div>)}</fieldset>{!content && <p className="notice error" role="alert">Количество стежков должно быть неотрицательным целым числом. Уменьшите слишком большие значения.</p>}</section>
    <section className="editor-section workspace-card" aria-labelledby="report-comment-title"><h2 id="report-comment-title">Комментарий и отправка</h2><label className="sr-only" htmlFor="report-comment">Комментарий</label><textarea id="report-comment" className="report-textarea" value={autosave.form.userComment} disabled={submitting} onChange={event => autosave.change('userComment', event.target.value)} placeholder="Комментарий (необязательно)" />
    <div className="autosave-state" aria-live="polite"><span>{autosave.status === 'saving' ? 'Сохранение…' : autosave.status === 'saved' ? 'Сохранено' : autosave.status === 'error' ? 'Ошибка сохранения' : 'Изменения ещё не сохранены'}</span>{autosave.error != null && <><p className="notice error" role="alert">{mutationError(autosave.error, 'save')}</p><Button type="button" variant="outline" disabled={submitting} onClick={() => void autosave.flush().catch(() => {})}><RefreshCw />Повторить сохранение</Button></>}</div>
    <section className="submission-section" aria-label="Отправка на проверку"><div className="submission-total"><strong>{normalized === null ? '—' : formatNumber(normalized)}</strong><span>{normalized === null ? 'крестиков' : pluralizeRu(normalized, ['крестик', 'крестика', 'крестиков'])}</span></div>
      <Button type="submit" disabled={submitting || requirements.length > 0}><Send />{submitting ? 'Отправляем…' : report.status === 'rejected' ? 'Повторно отправить на проверку' : 'Отправить на проверку'}</Button>
      {requirements.length > 0 && <ul className="submission-requirements" aria-label="Требования перед отправкой">{requirements.map(requirement => <li key={requirement}>{requirement}</li>)}</ul>}{submitError && <p className="notice error" role="alert">{submitError}</p>}
    </section>
    </section>
  </form>;
}
