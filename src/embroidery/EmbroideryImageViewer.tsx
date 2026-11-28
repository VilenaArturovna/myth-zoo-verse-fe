import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { isPhotoExpired, type SignedPhoto } from './photoModel';

// Read-only viewer: it never receives upload/delete callbacks or storage keys.
export function EmbroideryImageViewer({ images, initialId, onRefresh, onClose }: { images: SignedPhoto[]; initialId: string; onRefresh: () => Promise<void>; onClose: () => void }) {
  const [selectedId, setSelectedId] = useState(initialId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const index = Math.max(0, images.findIndex(photo => photo.id === selectedId));
  const photo = images[index];
  async function refresh() {
    if (pending.current) return; pending.current = true; setBusy(true); setError('');
    try { await onRefresh(); } catch { setError('Не удалось получить изображение. Попробуйте обновить ссылку.'); }
    finally { setBusy(false); pending.current = false; }
  }
  async function navigate(direction: number) {
    if (!images.length || pending.current) return;
    const next = images[(index + direction + images.length) % images.length];
    if (isPhotoExpired(next)) { await refresh(); }
    setSelectedId(next.id);
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault(); void navigate(event.key === 'ArrowLeft' ? -1 : 1);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  return <Dialog title="Просмотр изображений вышивки" onClose={onClose} className="embroidery-image-viewer">
    <div className="embroidery-viewer-content">
      <div className="embroidery-viewer-navigation"><Button type="button" variant="outline" disabled={images.length < 2 || busy} onClick={() => void navigate(-1)} aria-label="Предыдущее изображение">←</Button><span aria-live="polite">{images.length ? `${index + 1} / ${images.length}` : 'Изображений нет'}</span><Button type="button" variant="outline" disabled={images.length < 2 || busy} onClick={() => void navigate(1)} aria-label="Следующее изображение">→</Button></div>
      {busy && <p role="status">Обновляем ссылку…</p>}{error && <p role="alert">{error}</p>}
      {photo ? <ImageStage key={`${photo.id}:${photo.url}:${photo.expiresAt}`} photo={photo} onRefresh={refresh} busy={busy} /> : <p>Изображение больше недоступно.</p>}
    </div>
  </Dialog>;
}
function ImageStage({ photo, onRefresh, busy }: { photo: SignedPhoto; onRefresh: () => Promise<void>; busy: boolean }) {
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const [expired, setExpired] = useState(() => isPhotoExpired(photo));
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => { const timer = setTimeout(() => setExpired(true), Math.max(0, photo.expiresAt - Date.now())); return () => clearTimeout(timer); }, [photo.expiresAt]);
  function clamp(value: typeof view) {
    const maxX = Math.max(0, ((img.current?.offsetWidth ?? 0) * value.scale - (stage.current?.clientWidth ?? 0)) / 2);
    const maxY = Math.max(0, ((img.current?.offsetHeight ?? 0) * value.scale - (stage.current?.clientHeight ?? 0)) / 2);
    return { ...value, x: Math.max(-maxX, Math.min(maxX, value.x)), y: Math.max(-maxY, Math.min(maxY, value.y)) };
  }
  function zoom(delta: number) { setView(current => clamp({ ...current, scale: Math.min(6, Math.max(1, current.scale + delta)) })); }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!['+', '=', '-', '0'].includes(event.key)) return;
      event.preventDefault(); if (event.key === '0') setView({ scale: 1, x: 0, y: 0 }); else zoom(event.key === '-' ? -0.5 : 0.5);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const old = pointers.current.get(event.pointerId); if (!old) return;
    const previous = [...pointers.current.values()]; pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const next = [...pointers.current.values()];
    if (next.length === 2 && previous.length === 2) {
      const distance = (points: { x: number; y: number }[]) => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const before = distance(previous); if (before > 0) setView(current => clamp({ ...current, scale: Math.min(6, Math.max(1, current.scale * distance(next) / before)) }));
    } else setView(current => clamp({ ...current, x: current.x + event.clientX - old.x, y: current.y + event.clientY - old.y }));
  }
  return <div className="embroidery-viewer-image">
    <div className="embroidery-zoom-controls"><Button type="button" variant="outline" disabled={view.scale <= 1} aria-label="Уменьшить" onClick={() => zoom(-0.5)}>−</Button><output aria-label="Масштаб">{Math.round(view.scale * 100)}%</output><Button type="button" variant="outline" disabled={view.scale >= 6} aria-label="Увеличить" onClick={() => zoom(0.5)}>+</Button><Button type="button" variant="ghost" onClick={() => setView({ scale: 1, x: 0, y: 0 })}>Сбросить масштаб</Button></div>
    {failed || expired ? <div className="embroidery-image-unavailable"><p role="status">{expired ? 'Срок действия ссылки истёк.' : 'Изображение не загрузилось.'}</p><Button type="button" variant="outline" disabled={busy} onClick={async () => { await onRefresh(); setFailed(false); }}>Обновить изображение</Button></div> : <div ref={stage} className="embroidery-image-stage" tabIndex={0} role="region" aria-label="Изображение с увеличением" onPointerDown={event => { pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY }); event.currentTarget.setPointerCapture?.(event.pointerId); }} onPointerMove={pointerMove} onPointerUp={event => pointers.current.delete(event.pointerId)} onPointerCancel={event => pointers.current.delete(event.pointerId)} onLostPointerCapture={event => pointers.current.delete(event.pointerId)}>
      <img ref={img} src={photo.url} alt={photo.type === 'process' ? 'Фотография процесса — полный размер' : 'Обложка — полный размер'} referrerPolicy="no-referrer" draggable={false} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }} onError={() => setFailed(true)} />
    </div>}
    <p className="field-hint">Кнопки +/− меняют масштаб; увеличенное изображение можно перемещать мышью или касанием. Стрелки переключают фотографии, Escape закрывает просмотр.</p>
  </div>;
}
