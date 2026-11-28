import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { toast } from '@/components/Toast';
import { useChangeEmbroideryCoverTypeMutation } from './api';
import { useProjectImages } from './useProjectImages';
import { coverTypeLabels, photoError, type CoverType } from './photoModel';
import { PhotoThumbnail } from './PhotoThumbnail';
import { EmbroideryImageViewer } from './EmbroideryImageViewer';
import { DeleteImageDialog, UploadImageDialog } from './PhotoDialogs';

export function ProjectCover({ projectId, title, readOnly = false, publicAccess = false }: { projectId: string; title: string; readOnly?: boolean; publicAccess?: boolean }) {
  const media = useProjectImages(projectId, publicAccess);
  readOnly = readOnly || publicAccess;
  const photo = media.cover.error ? undefined : media.cover.currentData;
  const [action, setAction] = useState<'upload' | 'delete' | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [draft, setDraft] = useState<CoverType | null>(null);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);
  const [changeType, changing] = useChangeEmbroideryCoverTypeMutation();
  const pending = useRef(false);
  const type = photo?.type === 'manufacturer' || photo?.type === 'personal' ? photo.type : undefined;
  async function open() {
    if (pending.current || !photo) return; pending.current = true; setOpening(true); setError('');
    try { await media.prepareOpen(); setViewer(photo.id); } catch (error) { setError(photoError(error)); }
    finally { pending.current = false; setOpening(false); }
  }
  async function saveType() {
    if (pending.current || !draft) return; pending.current = true; setError('');
    try { await changeType({ id: projectId, type: draft }).unwrap(); setDraft(null); toast('Тип обложки сохранён.'); }
    catch (error) { setError(photoError(error)); }
    finally { pending.current = false; }
  }
  return <section className="embroidery-project-cover" aria-label="Обложка проекта">
    {photo ? <PhotoThumbnail photo={photo} label={`Обложка вышивки «${title}»`} onOpen={() => void open()} onRefresh={media.refresh} /> : !media.cover.error && <div className="embroidery-cover"><span>{title}</span></div>}
    {media.cover.isLoading && <QueryLoading label="Загружаем обложку…" />}
    {media.cover.error && <QueryError error={media.cover.error} message={photoError(media.cover.error)} retry={() => void media.cover.refetch()} busy={media.cover.isFetching} />}
    {type && <p className="field-hint">{coverTypeLabels[type]}</p>}
    {!readOnly && !media.cover.error && !media.cover.isLoading && <div className="embroidery-cover-controls"><Button variant="outline" disabled={changing.isLoading || opening} onClick={() => setAction('upload')}>{photo ? 'Заменить обложку' : 'Загрузить обложку'}</Button>{photo && <><Button variant="ghost" disabled={changing.isLoading || opening} onClick={() => setAction('delete')}>Удалить обложку</Button><label className="field">Тип обложки<select disabled={changing.isLoading} value={draft ?? type} onChange={event => setDraft(event.target.value as CoverType)}>{Object.entries(coverTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><Button variant="outline" disabled={changing.isLoading || !draft || draft === type} onClick={() => void saveType()}>Сохранить тип</Button></>}</div>}
    {opening && <p role="status">Обновляем изображение…</p>}{error && <p className="notice error" role="alert">{error}</p>}
    {action === 'upload' && !readOnly && <UploadImageDialog projectId={projectId} target="cover" existingCover={photo} photos={media.photos.currentData?.data ?? []} onClose={() => setAction(null)} />}
    {action === 'delete' && photo && !readOnly && <DeleteImageDialog projectId={projectId} photo={photo} onClose={() => setAction(null)} />}
    {viewer && <EmbroideryImageViewer initialId={viewer} images={media.images} onRefresh={media.refresh} onClose={() => setViewer(null)} />}
  </section>;
}
