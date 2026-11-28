import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCreateEmbroideryDesignerMutation, useEmbroideryDesignersQuery } from './api';
import { embroideryError, type Designer } from './model';

export function DesignerPicker({ value, onChange, allowCreate = true }: { value: Designer | null; onChange: (designer: Designer | null) => void; allowCreate?: boolean }) {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [suggestions, setSuggestions] = useState<Designer[]>([]);
  useEffect(() => { const timeout = setTimeout(() => { setQ(search.trim()); setPage(1); }, 300); return () => clearTimeout(timeout); }, [search]);
  const results = useEmbroideryDesignersQuery({ q, page }, { skip: !open });
  const [create, creation] = useCreateEmbroideryDesignerMutation();
  function select(designer: Designer) { onChange(designer); setOpen(false); setSearch(''); setMessage(''); setSuggestions([]); }
  async function add() {
    setMessage('');
    try {
      const result = await create(search.trim()).unwrap();
      onChange(result.designer); setSuggestions(result.suggestions); setOpen(false); setSearch('');
      setMessage(result.created ? 'Дизайнер добавлен.' : 'Такой дизайнер уже есть — выбран из справочника.');
    } catch (error) { setMessage(embroideryError(error)); }
  }
  return <div className="field embroidery-designer">
    <label htmlFor="designer-search">Дизайнер / производитель</label>
    {value && <div className="embroidery-selected"><span>{value.name}</span><Button type="button" variant="ghost" disabled={creation.isLoading} onClick={() => { onChange(null); setSuggestions([]); setMessage(''); }}>Убрать</Button></div>}
    <Input id="designer-search" value={search} maxLength={255} placeholder="Найти в справочнике" disabled={creation.isLoading} onFocus={() => setOpen(true)} onChange={event => { setSearch(event.target.value); setOpen(true); setMessage(''); }} />
    {open && <div className="embroidery-designer-results">
      {results.isFetching ? <p role="status">Ищем дизайнеров…</p> : results.error ? <><p role="alert">{embroideryError(results.error)}</p><Button type="button" variant="outline" onClick={() => void results.refetch()}>Повторить поиск</Button></> : <>
        {results.currentData?.data.map(designer => <Button type="button" variant="ghost" key={designer.id} onClick={() => select(designer)}>{designer.name}</Button>)}
        {results.currentData?.total === 0 && <p>Дизайнеры не найдены.</p>}
        {results.currentData && results.currentData.total > 24 && <div className="embroidery-pagination"><Button type="button" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Назад</Button><span>{page}</span><Button type="button" variant="outline" disabled={page * 24 >= results.currentData.total} onClick={() => setPage(page + 1)}>Далее</Button></div>}
      </>}
      {allowCreate && search.trim() && <Button type="button" variant="outline" disabled={creation.isLoading || q !== search.trim() || results.isFetching || !!results.error} onClick={() => void add()}>{creation.isLoading ? 'Добавляем…' : `Добавить «${search.trim()}»`}</Button>}
      <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Закрыть поиск</Button>
    </div>}
    {message && <p role="status" className="field-hint">{message}</p>}
    {suggestions.length > 0 && <div className="embroidery-designer-results"><p>В справочнике есть похожие названия. Можно выбрать одно из них:</p>{suggestions.map(designer => <Button type="button" variant="outline" key={designer.id} onClick={() => select(designer)}>{designer.name}</Button>)}</div>}
    <p className="field-hint">{allowCreate ? 'Выберите результат поиска или добавьте новое название в справочник.' : 'Выберите дизайнера из результатов поиска.'}</p>
  </div>;
}
