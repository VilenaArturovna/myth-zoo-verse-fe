import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { isPhotoExpired, type SignedPhoto } from './photoModel';

export function PhotoThumbnail({ photo, label, onOpen, onRefresh }: { photo: SignedPhoto; label: string; onOpen: () => void; onRefresh: () => Promise<void> }) {
  return <Thumbnail key={`${photo.id}:${photo.thumbnailUrl}:${photo.expiresAt}`} photo={photo} label={label} onOpen={onOpen} onRefresh={onRefresh} />;
}
function Thumbnail({ photo, label, onOpen, onRefresh }: { photo: SignedPhoto; label: string; onOpen: () => void; onRefresh: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  const [expired, setExpired] = useState(() => isPhotoExpired(photo));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), Math.max(0, photo.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [photo.expiresAt]);
  async function refresh() {
    setBusy(true);
    try { await onRefresh(); setFailed(false); setExpired(isPhotoExpired(photo)); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <div className="embroidery-photo-preview">
    {!failed && !expired ? <button type="button" className="embroidery-thumbnail-open" onClick={onOpen} aria-label={`Открыть: ${label}`}><img src={photo.thumbnailUrl} alt={label} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /></button> : <div className="embroidery-image-unavailable"><p role="status">{expired ? 'Срок действия ссылки истёк.' : 'Изображение недоступно.'}</p><Button type="button" variant="outline" disabled={busy} onClick={() => void refresh()}>{busy ? 'Обновляем…' : 'Обновить изображение'}</Button><Button type="button" variant="ghost" disabled={busy} onClick={onOpen}>Открыть изображение</Button></div>}
  </div>;
}
