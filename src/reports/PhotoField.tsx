import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Camera, ImagePlus, RefreshCw } from 'lucide-react';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/button';
import { useLazyPhotoQuery, useUploadPhotoMutation } from './api';
import { mutationError, photosExpired, validatePhoto, type PhotoState, type PhotoType } from './editorModel';
import type { ReportDetail } from './types';
import './PhotoField.css';

const labels: Record<PhotoType, string> = { start: 'Стартовое фото', finish: 'Финишное фото', screenshot: 'Скриншот Saga/Paradise' };
interface Props { report: Pick<ReportDetail, 'id' | 'status' | 'approvedAt' | 'startPhotoKey' | 'finishPhotoKey' | 'screenshotPhotoKey'>; type: PhotoType; editable: boolean; disabled?: boolean; onState?: (type: PhotoType, state: PhotoState) => void; compact?: boolean; uploadLabel?: string; home?: boolean; action?: ReactNode }

export function PhotoField({ report, type, editable, disabled, onState, compact = false, uploadLabel, home = false, action }: Props) {
  const [getPhoto] = useLazyPhotoQuery();
  const [upload] = useUploadPhotoMutation();
  const [url, setUrl] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState(false);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(() => photosExpired(report));
  const key = report[`${type}PhotoKey`];
  const hasPhoto = typeof key === 'string' && key.trim().length > 0;
  const active = useRef(true);
  const sequence = useRef(0);
  const uploading = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRead = useRef<{ abort?: () => void } | null>(null);
  const previewRef = useRef<string | null>(null);
  const retries = useRef(0);
  const stateHandler = useRef(onState); stateHandler.current = onState;
  const reportRef = useRef(report); reportRef.current = report;

  const setLocalPreview = useCallback((next: string | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next; setPreview(next);
  }, []);

  const read = useCallback(async (operation: number, afterUpload = false, preferCache = false): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    if (photosExpired(reportRef.current)) {
      if (active.current && sequence.current === operation) { setExpired(true); setUrl(null); setUploaded(false); }
      return;
    }
    try {
      let request = getPhoto({ id: report.id, type }, preferCache);
      pendingRead.current = request;
      let data = await request.unwrap();
      if (!active.current || sequence.current !== operation) return;
      if (preferCache && data.expiresAt !== undefined && data.expiresAt <= Date.now() + 5000) {
        request = getPhoto({ id: report.id, type }, false);
        pendingRead.current = request;
        data = await request.unwrap();
      }
      if (!active.current || sequence.current !== operation) return;
      setUrl(data.url); setUploaded(true); setError(''); setExpired(false); setLocalPreview(null);
      if (afterUpload) setFile(null);
      timer.current = setTimeout(() => {
        if (active.current && !uploading.current) {
          const next = ++sequence.current; setUrl(null);
          void read(next);
        }
      }, Math.max(1000, (data.expiresAt ?? Date.now() + data.expiresIn * 1000) - Date.now() - 5000));
    } catch {
      if (!active.current || sequence.current !== operation) return;
      setError(afterUpload ? 'Фотография загружена, но не удалось получить ссылку. Обновите изображение.' : 'Не удалось открыть фотографию. Попробуйте обновить изображение.');
    }
  }, [getPhoto, report.id, type, setLocalPreview]);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false; sequence.current++;
      if (timer.current) clearTimeout(timer.current);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, [read]);
  useEffect(() => {
    // A report refresh after upload may add its key before or after the URL arrives.
    // The upload owns that read; a rerender must not start a second one.
    if (!hasPhoto || uploaded || uploading.current) return;
    const operation = ++sequence.current;
    setBusy(true);
    void read(operation, false, true).finally(() => { if (active.current && sequence.current === operation) setBusy(false); });
  }, [hasPhoto, read, uploaded]);
  useEffect(() => { stateHandler.current?.(type, { uploaded, busy, unsaved: !!file }); }, [type, uploaded, busy, file]);

  async function send(selected: File) {
    if (uploading.current || !editable || disabled) return;
    const problem = validatePhoto(selected);
    if (problem) { setError(problem); return; }
    uploading.current = true;
    pendingRead.current?.abort?.();
    if (timer.current) clearTimeout(timer.current);
    const operation = ++sequence.current;
    setFile(selected); setLocalPreview(URL.createObjectURL(selected));
    setBusy(true); setError(''); retries.current = 0;
    try {
      await upload({ id: report.id, type, file: selected }).unwrap();
      if (!active.current || sequence.current !== operation) return;
      setUploaded(true); setFile(null); toast('Фото загружено');
      await read(operation, true);
    } catch (failure) {
      if (active.current && sequence.current === operation) setError(mutationError(failure, 'photo'));
    } finally {
      uploading.current = false;
      if (active.current && sequence.current === operation) setBusy(false);
    }
  }
  function refreshImage() {
    if (uploading.current || (!hasPhoto && !uploaded)) return;
    pendingRead.current?.abort?.();
    const operation = ++sequence.current;
    setError(''); setBusy(true);
    void read(operation).finally(() => { if (active.current && sequence.current === operation) setBusy(false); });
  }
  function imageFailed() {
    if (preview) { setError('Не удалось отобразить выбранный файл. Попробуйте другое изображение.'); return; }
    if (retries.current++ === 0) refreshImage();
    else { setUrl(null); setError('Не удалось отобразить фотографию. Обновите изображение или попробуйте позже.'); }
  }
  const controls = editable && <div className={`photo-actions ${home ? 'home-draft-actions' : ''}`}>
        <label title={home ? uploaded ? 'Заменить стартовое фото' : 'Загрузить стартовое фото' : undefined} className={`photo-picker ${busy || disabled ? 'picker-disabled' : ''}`}><ImagePlus aria-hidden="true" size={16} /><span>{home ? 'Стартовое фото' : uploaded ? (compact ? 'Заменить' : 'Заменить фото') : uploadLabel || (compact ? 'Загрузить' : 'Выбрать файл')}</span><input type="file" aria-label={`Выбрать файл: ${labels[type]}`} accept="image/jpeg,image/png,image/webp" disabled={busy || disabled} onChange={event => { const selected = event.target.files?.[0]; event.target.value = ''; if (selected) void send(selected); }} /></label>
        {!home && <label className={`photo-picker ${busy || disabled ? 'picker-disabled' : ''}`}><Camera aria-hidden="true" size={16} /><span className={compact ? 'sr-only' : undefined}>Камера</span><input type="file" aria-label={`Камера: ${labels[type]}`} accept="image/jpeg,image/png,image/webp" capture="environment" disabled={busy || disabled} onChange={event => { const selected = event.target.files?.[0]; event.target.value = ''; if (selected) void send(selected); }} /></label>}
        {action}
      </div>;
  return <section className={`photo-field ${compact ? 'compact-photo' : ''} ${home ? 'home-start-photo' : ''}`} aria-labelledby={`photo-${type}`}>
    <h3 id={`photo-${type}`} className={home ? 'sr-only' : undefined}>{labels[type]}{type === 'screenshot' && <span className="field-hint block">Необязательно</span>}</h3>
    {home && controls}
    {expired ? <p className="notice">Фотографии удалены по истечении срока хранения</p> : <>
      <div className="photo-preview">
        {(preview || url) ? <img className="report-photo" src={preview || url!} alt={labels[type]} onError={imageFailed} referrerPolicy="no-referrer" /> : !busy && !error && <p className="field-hint">Фото не загружено</p>}
      </div>
      {!home && controls}
      {busy && <p className="field-hint" role="status">{uploading.current ? 'Загружаем фотографию…' : 'Получаем фотографию…'}</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
      {file && !busy && <div className="profile-actions"><Button type="button" variant="outline" disabled={disabled} onClick={() => void send(file)}>Повторить загрузку</Button><Button type="button" variant="ghost" disabled={disabled} onClick={() => { setFile(null); setLocalPreview(null); setError(''); refreshImage(); }}>Отменить выбор</Button></div>}
      {error && !file && <Button type="button" variant="outline" disabled={busy} onClick={refreshImage}><RefreshCw />Обновить изображение</Button>}
      {editable && !compact && <p className="field-hint">JPEG, PNG или WebP · до 5 МБ</p>}
    </>}
  </section>;
}
