import { useEffect, useRef, useState } from 'react';
import { avatarValidation } from './model';
export function AvatarPicker({ file, onChange, disabled = false }: { file: File | null; onChange: (file: File | null) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!file) { setPreview(''); if (input.current) input.current.value = ''; return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <div className="field avatar-picker"><label htmlFor="avatar-file">Фотография (необязательно)</label>
    <input ref={input} id="avatar-file" type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled} aria-describedby={error ? 'avatar-file-error' : undefined}
      onChange={event => { const next = event.target.files?.[0] ?? null; const invalid = next ? avatarValidation(next) : ''; setError(invalid); onChange(invalid ? null : next); if (invalid) event.target.value = ''; }} />
    <p className="field-hint">JPG, PNG или WebP · до 10 МБ. HEIC/HEIF не поддерживаются.</p>
    {preview && <img className="profile-avatar" src={preview} alt="Предпросмотр аватара" />}
    {error && <p id="avatar-file-error" className="field-error" role="alert">{error}</p>}
  </div>;
}
