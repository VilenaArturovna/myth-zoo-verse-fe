import { useEffect, useRef, useState, type ReactNode } from 'react';
import { UserRound } from 'lucide-react';
import { authError } from '@/auth/errors';
import { Button } from '@/components/ui/button';
import { AVATAR_FORMAT_ERROR, AVATAR_SIZE_ERROR } from './model';
import { AvatarPicker } from './AvatarPicker';
import { useDeleteAvatarMutation, useLazyAvatarQuery, useUploadAvatarMutation } from './api';

export function AvatarEditor({ avatarUrl, editing, onClose, onBusyChange, children }: { avatarUrl: string | null; editing: boolean; onClose: () => void; onBusyChange: (busy: boolean) => void; children: ReactNode }) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [temporary, setTemporary] = useState<{ source: string | null; url: string | null } | null>(null);
  useEffect(() => { if (!editing) { setFile(null); setError(''); setNotice(''); } }, [editing]);
  const [upload, uploading] = useUploadAvatarMutation();
  const [remove, removing] = useDeleteAvatarMutation();
  const [refresh, refreshing] = useLazyAvatarQuery();
  const locked = useRef(false);
  const busy = uploading.isLoading || removing.isLoading || refreshing.isFetching;
  const url = temporary && temporary.source === avatarUrl ? temporary.url : avatarUrl;
  async function act(action: 'upload' | 'remove' | 'refresh') {
    if (locked.current || (action === 'upload' && !file)) return;
    locked.current = true; onBusyChange(true); setError(''); setNotice('');
    try {
      const next = await (action === 'upload' ? upload(file!) : action === 'remove' ? remove() : refresh()).unwrap();
      setTemporary({ source: avatarUrl, url: next.avatarUrl }); setFailedUrl(null);
      if (action !== 'refresh') { setFile(null); setNotice(action === 'remove' ? 'Аватар удалён.' : 'Аватар обновлён.'); }
    } catch (failure) { const status = failure && typeof failure === 'object' && 'status' in failure ? failure.status : undefined; setError(action === 'upload' && status === 413 ? AVATAR_SIZE_ERROR : action === 'upload' && status === 415 ? AVATAR_FORMAT_ERROR : authError(failure)); }
    finally { locked.current = false; onBusyChange(false); }
  }
  return <><div className="profile-heading">
    {url && failedUrl !== url ? <img className="profile-avatar" src={url} alt="Ваш аватар" onError={() => setFailedUrl(url)} /> : <UserRound className="profile-avatar avatar-placeholder" aria-label="Аватар отсутствует" />}
    {children}</div>
    {editing && <section className="profile-section avatar-editor" aria-label="Изменение фото" aria-busy={busy}>
    <AvatarPicker file={file} onChange={setFile} disabled={busy} />
    <div className="profile-form-actions">
      {file && <Button disabled={busy} onClick={() => void act('upload')}>{uploading.isLoading ? 'Загружаем…' : url ? 'Заменить аватар' : 'Загрузить аватар'}</Button>}
      {url && <Button variant="ghost" disabled={busy} onClick={() => void act('remove')}>{removing.isLoading ? 'Удаляем…' : 'Удалить аватар'}</Button>}
      {url && failedUrl === url && <Button variant="outline" disabled={busy} onClick={() => void act('refresh')}>Обновить аватар</Button>}
      <Button variant="ghost" disabled={busy} onClick={onClose}>Закрыть</Button>
    </div>
    {error && <p className="notice error" role="alert">{error}</p>}{notice && <p className="field-hint" role="status">{notice}</p>}
  </section>}</>;
}
