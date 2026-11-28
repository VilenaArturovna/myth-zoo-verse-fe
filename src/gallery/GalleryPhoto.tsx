import { useEffect, useRef, useState } from 'react';
import { Expand, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { GALLERY_FRESH_SECONDS, signedUrlExpiresAt } from './model';

interface Props { url?: string; label: string; onRefresh: () => Promise<string | undefined>; receivedAt?: number; enlarge?: boolean; eager?: boolean }
export function GalleryPhoto({ url, label, onRefresh, receivedAt, enlarge = false, eager = false }: Props) {
  const mountedAt = useRef(Date.now());
  const [source, setSource] = useState(() => ({ url, receivedAt: receivedAt ?? mountedAt.current }));
  const [now, setNow] = useState(Date.now);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(false);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const active = useRef(true);
  const deadline = source.url ? signedUrlExpiresAt(source.url) ?? source.receivedAt + GALLERY_FRESH_SECONDS * 1000 : 0;
  const expired = now >= deadline;
  useEffect(() => {
    active.current = true; return () => { active.current = false; };
  }, []);
  useEffect(() => {
    const update = () => setNow(Date.now()); update();
    const timer = window.setTimeout(update, Math.max(0, deadline - Date.now()));
    window.addEventListener('focus', update); document.addEventListener('visibilitychange', update);
    return () => { clearTimeout(timer); window.removeEventListener('focus', update); document.removeEventListener('visibilitychange', update); };
  }, [deadline]);
  useEffect(() => {
    const incomingAt = receivedAt ?? mountedAt.current;
    const incomingEnd = url ? signedUrlExpiresAt(url) ?? incomingAt + GALLERY_FRESH_SECONDS * 1000 : 0;
    if (expired && incomingEnd > Date.now() && (source.url !== url || source.receivedAt !== incomingAt)) {
      setSource({ url, receivedAt: incomingAt }); setFailed(false); setLoading(true); setZoom(false); setNow(Date.now());
    }
  }, [url, receivedAt, expired, source]);
  function imageError() { setFailed(true); setLoading(false); setZoom(false); }
  async function retry() {
    if (locked.current) return; locked.current = true; setBusy(true); setZoom(false);
    try {
      const next = await onRefresh();
      if (!active.current) return;
      if (!next || (signedUrlExpiresAt(next) ?? Infinity) <= Date.now()) { imageError(); return; }
      setSource({ url: next, receivedAt: Date.now() }); setFailed(false); setLoading(true); setZoom(false); setNow(Date.now());
    } catch { if (active.current) imageError(); }
    finally { locked.current = false; if (active.current) setBusy(false); }
  }
  const unavailable = failed || expired || !source.url;
  const photo = <img src={source.url} alt={label} className="gallery-photo" loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" onLoad={() => setLoading(false)} onError={imageError} />;
  return <figure className="gallery-photo-figure">
    <figcaption>{label}</figcaption>
    {unavailable ? <div className="gallery-image-error"><p role="status">{expired ? 'Срок действия ссылки истёк.' : 'Фотография недоступна.'}</p><Button type="button" variant="outline" disabled={busy} onClick={() => void retry()}><RefreshCw />Повторить</Button></div> : <>
      {loading && <div className="gallery-photo-skeleton" role="status" aria-label={`Загружаем: ${label}`} />}
      {enlarge ? <button type="button" className="gallery-photo-open" aria-label={`Увеличить: ${label}`} onClick={() => setZoom(true)}>{photo}<span><Expand size={16} aria-hidden="true" />Увеличить</span></button> : photo}
      {zoom && <Dialog title={label} onClose={() => setZoom(false)} className="photo-dialog"><img className="review-photo-large" src={source.url} alt={`${label} — увеличенный просмотр`} referrerPolicy="no-referrer" onError={imageError} /></Dialog>}
    </>}
  </figure>;
}
