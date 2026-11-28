import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { formatDateTime } from '@/lib/format';
import { useProjectImages } from './useProjectImages';
import { photoError, type SignedPhoto } from './photoModel';
import { PhotoThumbnail } from './PhotoThumbnail';
import { EmbroideryImageViewer } from './EmbroideryImageViewer';
import { DeleteImageDialog, UploadImageDialog } from './PhotoDialogs';

export function ProjectPhotos({ projectId, readOnly = false, publicAccess = false }: { projectId: string; readOnly?: boolean; publicAccess?: boolean }) {
  const media = useProjectImages(projectId, publicAccess);
  readOnly = readOnly || publicAccess;
  const photos = media.photos.error ? undefined : media.photos.currentData?.data;
  const [upload, setUpload] = useState(false);
  const [remove, setRemove] = useState<SignedPhoto | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  const pending = useRef(false);
  async function open(photo: SignedPhoto) {
    if (pending.current) return; pending.current = true; setOpening(true); setError('');
    try { await media.prepareOpen(); setViewer(photo.id); } catch (error) { setError(photoError(error)); }
    finally { pending.current = false; setOpening(false); }
  }
  return <section className="workspace-card embroidery-process-photos" aria-label="Фотографии процесса"><div className="embroidery-section-heading"><h2>Фотографии процесса</h2>{!readOnly && photos && <Button disabled={opening} onClick={() => setUpload(true)}>Добавить фотографию</Button>}</div>
    {media.photos.isLoading && <QueryLoading label="Загружаем фотографии…" />}
    {media.photos.error && <QueryError error={media.photos.error} message={photoError(media.photos.error)} retry={() => void media.photos.refetch()} busy={media.photos.isFetching} />}
    {photos && !photos.length && <p className="muted">Фотографий процесса пока нет.</p>}
    {photos && photos.length >= 3 && <p className="field-hint">Уже загружены три фотографии. Новая заменит самую старую после успешной загрузки.</p>}
    {photos && <div className="embroidery-process-grid">{photos.map((photo, index) => <figure key={photo.id}><PhotoThumbnail photo={photo} label={`Фотография процесса ${index + 1}`} onOpen={() => void open(photo)} onRefresh={media.refresh} /><figcaption>{formatDateTime(photo.uploadedAt) && <time dateTime={photo.uploadedAt}>{formatDateTime(photo.uploadedAt)}</time>}{!readOnly && <Button variant="ghost" disabled={opening} onClick={() => setRemove(photo)} aria-label={`Удалить фотографию ${index + 1}`}>Удалить</Button>}</figcaption></figure>)}</div>}
    {opening && <p role="status">Обновляем изображение…</p>}{error && <p className="notice error" role="alert">{error}</p>}
    {upload && !readOnly && <UploadImageDialog projectId={projectId} target="photos" photos={photos ?? []} onClose={() => setUpload(false)} />}
    {remove && !readOnly && <DeleteImageDialog projectId={projectId} photo={remove} onClose={() => setRemove(null)} />}
    {viewer && <EmbroideryImageViewer images={media.images} initialId={viewer} onRefresh={media.refresh} onClose={() => setViewer(null)} />}
  </section>;
}
