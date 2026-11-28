import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StitchInput } from '@/components/ui/stitch-input';
import { toast } from '@/components/Toast';
import { useCreateEmbroideryProjectMutation } from './api';
import { DesignerPicker } from './DesignerPicker';
import { createPayload, decimalFields, defaults, embroideryError, integerFields, statuses, statusNames, stitchKinds, stitchLabels, textFields, type Designer, type FormValues } from './model';
import './embroidery.css';

export default function NewEmbroideryPage() {
  const [values, setValues] = useState<FormValues>({ ...defaults });
  const [designer, setDesigner] = useState<Designer | null>(null);
  const [error, setError] = useState('');
  const [create, mutation] = useCreateEmbroideryProjectMutation();
  const navigate = useNavigate();
  const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));
  function field(key: string, label: string, kind: 'text' | 'integer' | 'decimal' = 'text') {
    return <div className="field" key={key}><label htmlFor={key}>{label}</label>{kind === 'integer'
      ? <StitchInput id={key} value={values[key] || ''} emptyAsZero={false} onValueChange={value => set(key, value)} />
      : <Input id={key} inputMode={kind === 'decimal' ? 'decimal' : undefined} value={values[key] || ''} maxLength={kind === 'text' ? 255 : 16} onChange={event => set(key, kind === 'decimal' ? event.target.value.replace(',', '.') : event.target.value)} />}</div>;
  }
  const stitches = (prefix: string) => <div className="embroidery-fields">{stitchKinds.map((kind, index) => field(`${prefix}${kind}`, stitchLabels[index], 'integer'))}</div>;
  async function submit(event: FormEvent) {
    event.preventDefault(); if (mutation.isLoading) return; setError('');
    let input;
    try { input = createPayload(values, designer); } catch (error) { setError((error as Error).message); return; }
    try { const project = await create(input).unwrap(); toast('Вышивка добавлена.'); void navigate(`/embroidery/projects/${encodeURIComponent(project.id)}`); }
    catch (error) { setError(embroideryError(error)); }
  }
  return <section className="page-section embroidery-page embroidery-form-page">
    <Link to="/embroidery/my" className="muted">← Мои вышивки</Link>
    <h1 className="page-title">Добавить вышивку</h1>
    <form aria-label="Новая вышивка" onSubmit={event => void submit(event)} noValidate>
      <fieldset disabled={mutation.isLoading} className="embroidery-form-fieldset">
        <section className="workspace-card embroidery-form-section">
          <div className="field"><label htmlFor="title">Название *</label><Input id="title" required maxLength={255} value={values.title} onChange={event => set('title', event.target.value)} aria-invalid={!!error && !values.title.trim()} /></div>
          <DesignerPicker value={designer} onChange={setDesigner} />
          <div className="embroidery-fields">{field('article', 'Артикул')}{field('technique', 'Техника вышивания')}
            <div className="field"><label htmlFor="status">Статус</label><select id="status" value={values.status} onChange={event => set('status', event.target.value)}>{statuses.map(status => <option key={status} value={status}>{statusNames[status]}</option>)}</select></div>
            <div className="field"><label htmlFor="trackingMode">Способ учёта прогресса</label><select id="trackingMode" value={values.trackingMode} onChange={event => set('trackingMode', event.target.value)}><option value="stitches">По стежкам</option><option value="percentage">В процентах</option></select></div>
          </div>
          <div className="field"><label htmlFor="visibility">Публичность</label><select id="visibility" value={values.visibility} onChange={event => set('visibility', event.target.value)}><option value="public">Публичный</option><option value="private">Личный</option></select><p className="field-hint">{values.visibility === 'public' ? 'Проект будет доступен в общем каталоге. Личный дневник и затраченное время останутся приватными.' : 'Проект будет виден только вам.'}</p></div>
        </section>
        <details className="workspace-card"><summary>Дополнительные характеристики</summary><div className="embroidery-form-section">
          <div className="embroidery-fields">{integerFields.map(([key, label]) => field(key, label, 'integer'))}{decimalFields.map(([key, label]) => field(key, label, 'decimal'))}{textFields.slice(2).map(([key, label]) => field(key, label))}
            <div className="field"><label htmlFor="patternType">Тип схемы</label><select id="patternType" value={values.patternType || ''} onChange={event => set('patternType', event.target.value)}><option value="">Не указан</option><option value="electronic">Электронная</option><option value="paper">Бумажная</option></select></div>
          </div>
          {['description', 'notes'].map(key => <div className="field" key={key}><label htmlFor={key}>{key === 'notes' ? 'Личные заметки' : 'Описание'}</label><textarea id={key} maxLength={10000} value={values[key] || ''} onChange={event => set(key, event.target.value)} /></div>)}
        </div></details>
        {values.trackingMode === 'stitches' && <details className="workspace-card"><summary>Объём работы</summary><p className="field-hint">Неизвестное количество оставьте пустым.</p>{stitches('total')}</details>}
        {values.status !== 'planned' && <details className="workspace-card"><summary>Уже вышито</summary><p className="field-hint">Начальный прогресс сохранится без создания дневниковой записи.</p>{values.trackingMode === 'stitches' ? stitches('initial') : field('initialPercentage', 'Начальная готовность, %', 'decimal')}<div className="embroidery-fields">{field('hours', 'Затрачено часов', 'integer')}{field('minutes', 'Затрачено минут', 'integer')}</div></details>}
        {values.status === 'completed' && <section className="workspace-card embroidery-form-section"><h2>Завершённая вышивка</h2><p>Готовность — 100%. Дату завершения можно не указывать.</p><div className="field"><label htmlFor="datePrecision">Точность даты</label><select id="datePrecision" value={values.datePrecision} onChange={event => setValues(current => ({ ...current, datePrecision: event.target.value, completedAt: '' }))}><option value="day">Точная дата</option><option value="month">Месяц и год</option><option value="year">Только год</option></select></div><div className="field"><label htmlFor="completedAt">Дата завершения</label><Input id="completedAt" type={values.datePrecision === 'year' ? 'text' : values.datePrecision === 'month' ? 'month' : 'date'} inputMode={values.datePrecision === 'year' ? 'numeric' : undefined} maxLength={values.datePrecision === 'year' ? 4 : undefined} placeholder={values.datePrecision === 'year' ? 'ГГГГ' : undefined} value={values.completedAt || ''} onChange={event => set('completedAt', event.target.value)} /></div></section>}
      </fieldset>
      {error && <p role="alert" className="query-error">{error}</p>}
      <div className="embroidery-save"><Button type="submit" disabled={mutation.isLoading}>{mutation.isLoading ? 'Сохраняем…' : 'Создать вышивку'}</Button><Button variant="ghost" asChild><Link to="/embroidery/my">Отмена</Link></Button></div>
    </form>
  </section>;
}
