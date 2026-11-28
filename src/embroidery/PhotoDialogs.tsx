import { useRef, useState, type FormEvent } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/Toast';
import { useDeleteEmbroideryImageMutation, useUploadEmbroideryImageMutation } from './api';
import { PHOTO_ACCEPT, coverTypeLabels, isPhotoExpired, oldestPhoto, photoError, validatePhoto, type CoverType, type SignedPhoto } from './photoModel';
import { formatDateTime } from '@/lib/format';

export function UploadImageDialog({ projectId, target, existingCover, photos, onClose }: { projectId: string; target: 'cover' | 'photos'; existingCover?: SignedPhoto | null; photos: SignedPhoto[]; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState<CoverType | ''>(existingCover?.type === 'personal' || existingCover?.type === 'manufacturer' ? existingCover.type : '');
  const [error, setError] = useState('');
  const [upload, mutation] = useUploadEmbroideryImageMutation();
  const pending = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const replacing = target === 'photos' && photos.length >= 3;
  const oldest = replacing ? oldestPhoto(photos) : undefined;
  const title = target === 'cover' ? existingCover ? 'Заменить обложку' : 'Загрузить обложку' : 'Добавить фотографию';
  async function submit(event: FormEvent) {
    event.preventDefault(); if (pending.current || !file) return;
    const invalid = validatePhoto(file); if (invalid) { setError(invalid); return; }
    pending.current = true; setError('');
    try { await upload({ id: projectId, target, file, ...(type && target === 'cover' ? { type } : {}) }).unwrap(); toast('Изображение загружено.'); onClose(); }
    catch (error) { setError(photoError(error)); }
    finally { pending.current = false; }
  }
  return <Dialog title={title} onClose={onClose} busy={mutation.isLoading} className="embroidery-photo-dialog"><form aria-label={title} onSubmit={event => void submit(event)}>
    <p className="field-hint">JPEG, PNG или WebP, до 5 МБ. Выберите файл из галереи или воспользуйтесь камерой устройства.</p>
    <fieldset disabled={mutation.isLoading} className="embroidery-form-fieldset"><label className="field">Изображение<input ref={input} type="file" accept={PHOTO_ACCEPT} onChange={event => { const next = event.target.files?.[0] ?? null; setFile(next); setError(next ? validatePhoto(next) ?? '' : ''); }} /></label>
      {file && <div className="embroidery-selected-file"><p>Выбран файл: {file.name}</p><Button type="button" variant="ghost" onClick={() => { setFile(null); setError(''); if (input.current) input.current.value = ''; }}>Отменить выбор</Button></div>}
      {target === 'cover' && <label className="field">Тип обложки<select value={type} onChange={event => setType(event.target.value as CoverType | '')}><option value="">По умолчанию</option>{Object.entries(coverTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
    </fieldset>
    {replacing && <div className="notice warning"><p>Новая фотография заменит самую старую после успешной загрузки.</p>{oldest && <figure>{!isPhotoExpired(oldest) && <img className="embroidery-replaced-preview" src={oldest.thumbnailUrl} alt="Фотография, которая будет заменена" referrerPolicy="no-referrer" />}<figcaption>Будет заменена фотография от {formatDateTime(oldest.uploadedAt)}.</figcaption></figure>}</div>}
    {mutation.isLoading && <p role="status">Загружаем изображение…</p>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="embroidery-dialog-actions"><Button type="submit" disabled={mutation.isLoading || !file || !!(file && validatePhoto(file))}>Загрузить изображение</Button><Button type="button" variant="outline" disabled={mutation.isLoading} onClick={onClose}>Отмена</Button></div>
  </form></Dialog>;
}
export function DeleteImageDialog({ projectId, photo, onClose }: { projectId: string; photo: SignedPhoto; onClose: () => void }) {
  const [remove, mutation] = useDeleteEmbroideryImageMutation();
  const [error, setError] = useState('');
  const pending = useRef(false);
  const isCover = photo.type !== 'process';
  async function confirm(event: FormEvent) {
    event.preventDefault(); if (pending.current) return; pending.current = true; setError('');
    try { await remove({ id: projectId, ...(isCover ? {} : { photoId: photo.id }) }).unwrap(); toast('Изображение удалено.'); onClose(); }
    catch (error) { setError(photoError(error)); }
    finally { pending.current = false; }
  }
  return <Dialog title={isCover ? 'Удалить обложку' : 'Удалить фотографию'} onClose={onClose} busy={mutation.isLoading}><form aria-label="Удаление изображения" onSubmit={event => void confirm(event)}><p>{isCover ? 'Обложка будет удалена. Вместо неё появится заглушка.' : 'Эта фотография процесса будет удалена.'} Дневниковые записи и остальные фотографии сохранятся.</p>{error && <p role="alert" className="notice error">{error}</p>}<div className="embroidery-dialog-actions"><Button type="submit" className="embroidery-danger-action" disabled={mutation.isLoading}>{mutation.isLoading ? 'Удаляем…' : 'Подтвердить удаление'}</Button><Button type="button" variant="outline" disabled={mutation.isLoading} onClick={onClose}>Отмена</Button></div></form></Dialog>;
}
