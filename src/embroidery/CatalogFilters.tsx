import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DesignerPicker } from './DesignerPicker';
import { statuses, statusNames } from './model';

export function CatalogFilters({ params, onChange, onReset }: { params: URLSearchParams; onChange: (changes: Record<string, string>) => void; onReset: () => void }) {
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);
  const [fields, setFields] = useState({ article: params.get('article') ?? '', technique: params.get('technique') ?? '', fabricType: params.get('fabricType') ?? '', fabricCount: params.get('fabricCount') ?? '' });
  const [error, setError] = useState('');
  const serialized = params.toString();
  useEffect(() => { setSearch(q); }, [q]);
  useEffect(() => { const next = new URLSearchParams(serialized); setFields({ article: next.get('article') ?? '', technique: next.get('technique') ?? '', fabricType: next.get('fabricType') ?? '', fabricCount: next.get('fabricCount') ?? '' }); }, [serialized]);
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => onChange({ q: search.trim() }), 300);
    return () => clearTimeout(timer);
  }, [search, q, onChange]);
  const onlyStitched = params.get('onlyStitched') === 'true';
  const designerId = params.get('designerId');
  return <div className="embroidery-catalog-filters">
    <div className="embroidery-filters"><div className="field"><label htmlFor="catalog-search">Поиск по названию, дизайнеру или артикулу</label><Input id="catalog-search" type="search" maxLength={255} value={search} onChange={event => setSearch(event.target.value)} /></div>
      <div className="field"><label htmlFor="catalog-sort">Сортировка</label><select id="catalog-sort" value={params.get('sort') || 'auto'} onChange={event => onChange({ sort: event.target.value === 'auto' ? '' : event.target.value })}><option value="auto">{q ? 'По релевантности' : 'Новые проекты'}</option><option value="createdAt">По дате добавления</option><option value="title">По названию</option><option value="completedAt">По дате завершения</option></select></div>
    </div>
    <label className="embroidery-stitched-filter"><input type="checkbox" checked={onlyStitched} onChange={event => onChange({ onlyStitched: event.target.checked ? 'true' : '', status: event.target.checked ? 'completed' : '' })} />Только отшивы</label>
    {onlyStitched && <p className="field-hint">Только завершённые работы с фотографией собственной вышивки</p>}
    <details className="workspace-card"><summary>Фильтры</summary><form aria-label="Фильтры каталога" onSubmit={event => { event.preventDefault(); setError(''); if (fields.fabricCount && !/^\d{1,5}(\.\d{1,4})?$/.test(fields.fabricCount)) { setError('Укажите корректный каунт, до 4 знаков после точки.'); return; } onChange(fields); }}>
      <div className="field"><label htmlFor="catalog-status">Статус</label><select id="catalog-status" disabled={onlyStitched} value={onlyStitched ? 'completed' : params.get('status') ?? ''} onChange={event => onChange({ status: event.target.value })}><option value="">Все статусы</option>{statuses.map(status => <option key={status} value={status}>{statusNames[status]}</option>)}</select></div>
      <DesignerPicker allowCreate={false} value={designerId ? { id: designerId, name: params.get('designerName') || 'Дизайнер выбран' } : null} onChange={designer => onChange({ designerId: designer?.id ?? '', designerName: designer?.name ?? '', article: '' })} />
      <div className="embroidery-fields">{[['article', 'Артикул'], ['technique', 'Техника'], ['fabricType', 'Тип основы'], ['fabricCount', 'Каунт']].map(([key, label]) => <div className="field" key={key}><label htmlFor={`catalog-${key}`}>{label}</label><Input id={`catalog-${key}`} inputMode={key === 'fabricCount' ? 'decimal' : undefined} value={fields[key as keyof typeof fields]} maxLength={255} onChange={event => setFields(current => ({ ...current, [key]: key === 'fabricCount' ? event.target.value.replace(',', '.') : event.target.value }))} /></div>)}</div>
      <p className="field-hint">Артикул ищется среди работ выбранного дизайнера, если он указан.</p>{error && <p role="alert" className="notice error">{error}</p>}
      <div className="embroidery-project-actions"><Button type="submit" variant="outline">Применить фильтры</Button><Button type="button" variant="ghost" onClick={() => { setSearch(''); setError(''); onReset(); }}>Сбросить фильтры</Button></div>
    </form></details>
  </div>;
}
