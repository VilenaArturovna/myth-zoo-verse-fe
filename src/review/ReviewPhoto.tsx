import { useCallback, useEffect, useRef, useState } from 'react';
import { Expand, RefreshCw } from 'lucide-react';
import { useLazyPhotoQuery } from '@/reports/api';
import type { PhotoType } from '@/reports/editorModel';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { errorStatus, secondsRemaining, type ReviewReport } from './model';

const labels = { start: 'Стартовое фото', finish: 'Финишное фото', screenshot: 'Скриншот Saga/Paradise' };
export function ReviewPhoto({ report, type, expired }: { report: ReviewReport; type: PhotoType; expired: boolean }) {
  const [getPhoto] = useLazyPhotoQuery();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [zoom, setZoom] = useState(false);
  const active = useRef(true);
  const sequence = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageRetries = useRef(0);
  const read = useCallback(async (): Promise<void> => {
    if (secondsRemaining(report.reviewExpiresAt) === 0) { setUrl(''); setZoom(false); setBusy(false); return; }
    const operation = ++sequence.current;
    if (timer.current) clearTimeout(timer.current);
    setBusy(true); setMessage('');
    try {
      const link = await getPhoto({ id: report.id, type }, false).unwrap();
      if (!active.current || operation !== sequence.current) return;
      if (secondsRemaining(report.reviewExpiresAt) === 0) { setUrl(''); return; }
      setUrl(link.url);
      timer.current = setTimeout(() => { if (active.current) { setUrl(''); void read(); } }, Math.max(1000, link.expiresIn * 1000 - 3000));
    } catch (error) {
      if (!active.current || operation !== sequence.current) return;
      setUrl(''); setZoom(false);
      setMessage(errorStatus(error) === 404
        ? type === 'screenshot' ? 'Дополнительный скриншот не загружен.' : 'Фотография недоступна.'
        : 'Не удалось открыть фотографию. Обновите изображение или назначение.');
    } finally { if (active.current && operation === sequence.current) setBusy(false); }
  }, [getPhoto, report.id, report.reviewExpiresAt, type]);
  useEffect(() => {
    active.current = true;
    if (expired) { sequence.current++; setUrl(''); setZoom(false); setBusy(false); }
    else void read();
    return () => { active.current = false; sequence.current++; if (timer.current) clearTimeout(timer.current); };
  }, [read, expired]);
  function failed() {
    if (imageRetries.current++ === 0) void read();
    else { setUrl(''); setZoom(false); setMessage('Фотография недоступна. Попробуйте обновить изображение.'); }
  }
  if (type === 'screenshot' && !url) return null;
  return <section className="review-photo workspace-card"><h3>{labels[type]}</h3>
    {url && !expired && <><button className="review-photo-open" type="button" aria-label={`Увеличить: ${labels[type]}`} onClick={() => setZoom(true)}><img className="report-photo" src={url} alt={labels[type]} referrerPolicy="no-referrer" onError={failed} /><span className="review-photo-zoom" aria-hidden="true"><Expand size={16} /></span></button>{zoom && <Dialog title={labels[type]} onClose={() => setZoom(false)} className="photo-dialog"><img className="review-photo-large" src={url} alt={`${labels[type]} — увеличенный просмотр`} referrerPolicy="no-referrer" onError={failed} /></Dialog>}</>}
    {busy && !expired && <p className="field-hint" role="status">Загружаем фотографию…</p>}
    {expired ? <p className="field-hint">Время доступа к фотографии истекло.</p> : message && <><p className="field-hint">{message}</p><Button type="button" variant="outline" disabled={busy} onClick={() => { imageRetries.current = 0; void read(); }}><RefreshCw />Обновить изображение</Button></>}
  </section>;
}
