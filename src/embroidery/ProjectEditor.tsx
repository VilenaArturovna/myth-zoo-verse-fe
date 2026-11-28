import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StitchInput } from '@/components/ui/stitch-input';
import { toast } from '@/components/Toast';
import { useUpdateEmbroideryProjectMutation } from './api';
import { DesignerPicker } from './DesignerPicker';
import { decimalFields, embroideryError, integerFields, stitchKinds, stitchLabels, textFields, type Project } from './model';
import { editPayload, editValues } from './lifecycle';

export function ProjectEditor({ project, onClose }: { project: Project; onClose: () => void }) {
  const [original] = useState(project);
  const [values, setValues] = useState(() => editValues(project));
  const [designer, setDesigner] = useState(project.designer);
  const [error, setError] = useState('');
  const [save, mutation] = useUpdateEmbroideryProjectMutation();
  const pending = useRef(false);
  const set = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));
  function field(key: string, label: string, kind: 'text' | 'integer' | 'decimal' = 'text') {
    return <div className="field" key={key}><label htmlFor={`edit-${key}`}>{label}</label>{kind === 'integer'
      ? <StitchInput id={`edit-${key}`} value={values[key] || ''} emptyAsZero={false} onValueChange={value => set(key, value)} />
      : <Input id={`edit-${key}`} inputMode={kind === 'decimal' ? 'decimal' : undefined} maxLength={kind === 'text' ? 255 : 16} value={values[key] || ''} onChange={event => set(key, kind === 'decimal' ? event.target.value.replace(',', '.') : event.target.value)} />}</div>;
  }
  const stitches = (prefix: string) => <div className="embroidery-fields">{stitchKinds.map((kind, index) => field(`${prefix}${kind}`, stitchLabels[index], 'integer'))}</div>;
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending.current) return; setError('');
    let changes;
    try { changes = editPayload(original, values, designer); } catch (error) { setError((error as Error).message); return; }
    if (!Object.keys(changes).length) { onClose(); return; }
    pending.current = true;
    try { await save({ id: project.id, changes }).unwrap(); toast('Изменения сохранены.'); onClose(); }
    catch (error) { setError(embroideryError(error)); }
    finally { pending.current = false; }
  }
  return <form className="embroidery-editor" aria-label="Редактирование вышивки" noValidate onSubmit={event => void submit(event)}>
    <fieldset className="embroidery-form-fieldset" disabled={mutation.isLoading}>
      <section className="workspace-card embroidery-form-section"><h2>Редактирование вышивки</h2>{field('title', 'Название *')}<DesignerPicker value={designer} onChange={setDesigner} />
        <div className="embroidery-fields">{textFields.map(([key, label]) => field(key, label))}{integerFields.map(([key, label]) => field(key, label, 'integer'))}{decimalFields.map(([key, label]) => field(key, label, 'decimal'))}
          <div className="field"><label htmlFor="edit-patternType">Тип схемы</label><select id="edit-patternType" value={values.patternType} onChange={event => set('patternType', event.target.value)}><option value="">Не указан</option><option value="electronic">Электронная</option><option value="paper">Бумажная</option></select></div>
        </div>
        <div className="field"><label htmlFor="edit-visibility">Публичность</label><select id="edit-visibility" value={values.visibility} onChange={event => set('visibility', event.target.value)}><option value="public">Публичный</option><option value="private">Личный</option></select><p className="field-hint">Публичный проект виден в общем каталоге. Личные заметки остаются приватными. Изменение применится после сохранения.</p></div>
        {['description', 'notes'].map(key => <div className="field" key={key}><label htmlFor={`edit-${key}`}>{key === 'notes' ? 'Личные заметки' : 'Описание'}</label><textarea id={`edit-${key}`} maxLength={10000} value={values[key]} onChange={event => set(key, event.target.value)} /></div>)}
      </section>
      {project.trackingMode === 'stitches' && <details className="workspace-card"><summary>Плановый объём</summary><p className="field-hint">Пустое поле — неизвестное количество; ноль — известное отсутствие стежков этого вида.</p>{stitches('total')}</details>}
      {!['planned', 'completed'].includes(project.status) && <details className="workspace-card"><summary>Начальный прогресс</summary><p className="field-hint">Изменения не создают дневниковую запись. Сервер проверит совместимость с существующими записями.</p>{project.trackingMode === 'stitches' ? stitches('initial') : field('initialPercentage', 'Начальная готовность, %', 'decimal')}<div className="embroidery-fields">{field('hours', 'Затрачено часов', 'integer')}{field('minutes', 'Затрачено минут', 'integer')}</div></details>}
    </fieldset>
    {error && <p role="alert" className="query-error">{error}</p>}
    <div className="embroidery-save"><Button type="submit" disabled={mutation.isLoading}>{mutation.isLoading ? 'Сохраняем…' : 'Сохранить изменения'}</Button><Button type="button" variant="ghost" disabled={mutation.isLoading} onClick={onClose}>Отмена</Button></div>
  </form>;
}
