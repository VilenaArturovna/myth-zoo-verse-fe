import { Clock3, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import { reportError } from '@/reports/model';

export function QueryLoading({ label }: { label: string }) {
  return <div className="query-loading" role="status"><Clock3 size={18} aria-hidden="true" /><span>{label}</span></div>;
}

export function QueryError({ error, retry, title = 'Не удалось загрузить данные', busy = false, message }: { error: unknown; retry: () => void; title?: string; busy?: boolean; message?: string }) {
  return <div className="query-error"><div role="alert"><p className="font-medium">{title}</p><p className="text-sm">{message ?? reportError(error)}</p></div><Button variant="outline" disabled={busy} onClick={retry}><RefreshCw />{busy ? 'Обновляем…' : 'Повторить'}</Button></div>;
}
