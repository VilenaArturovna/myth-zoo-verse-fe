import { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { QueryError, QueryLoading } from '@/components/QueryFeedback';
import { useCreateReportMutation, useReportQuery, useUploadPhotoMutation } from './api';
import { reportPath, summarizeReports } from './model';
import { CodeWord } from './CodeWord';
import { UnsavedChanges } from './UnsavedChanges';
import { mutationError, validatePhoto } from './editorModel';
import type { ReportSummary } from './types';

function CurrentDraft({ draft }: { draft: ReportSummary }) {
  const { data: report } = useReportQuery(draft.id);
  const [upload] = useUploadPhotoMutation();
  const [uploaded, setUploaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const locked = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const hasPhoto = uploaded || !!report?.startPhotoKey?.trim();
  async function send(file: File) {
    if (locked.current || hasPhoto) return;
    const problem = validatePhoto(file);
    if (problem) { setError(problem); return; }
    locked.current = true; setBusy(true); setError('');
    try {
      await upload({ id: draft.id, type: 'start', file }).unwrap();
      if (active.current) setUploaded(true);
    } catch (failure) {
      if (active.current) setError(mutationError(failure, 'photo'));
    } finally {
      locked.current = false;
      if (active.current) setBusy(false);
    }
  }
  return <>
    <UnsavedChanges when={busy} />
    <div className="home-draft-summary">
      <CodeWord word={draft.codeWord} embedded />
      {hasPhoto && <span className="home-photo-added" role="status"><Check size={16} aria-hidden="true" />Фото добавлено</span>}
    </div>
    <div className="home-draft-actions">
      {!hasPhoto && <label title="Загрузить стартовое фото" className={`photo-picker ${busy ? 'picker-disabled' : ''}`}><ImagePlus size={16} aria-hidden="true" /><span>Стартовое фото</span><input type="file" aria-label="Выбрать файл: Стартовое фото" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void send(file); }} /></label>}
      <Button asChild><Link to={reportPath(draft.id)}>Сдать отчёт</Link></Button>
    </div>
    {busy && <p className="field-hint" role="status">Загружаем фотографию…</p>}
    {error && <p className="notice error" role="alert">{error}</p>}
  </>;
}

export function ReportEntry({ reports, loading, error, retry, refreshing = false }: { reports?: ReportSummary[]; loading: boolean; error?: unknown; retry: () => { unwrap: () => Promise<ReportSummary[]> }; refreshing?: boolean }) {
  const [create] = useCreateReportMutation();
  const [created, setCreated] = useState<ReportSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const locked = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const cachedCreated = created ? reports?.find(report => report.id === created.id) : undefined;
  const draft = summarizeReports(reports ?? []).draft ?? (created && (!cachedCreated || cachedCreated.status === 'draft') ? created : undefined);
  useEffect(() => { if (cachedCreated && cachedCreated.status !== 'draft') setCreated(null); }, [cachedCreated]);
  async function getWord() {
    if (locked.current || draft) return;
    locked.current = true; setBusy(true); setFailure('');
    try { const result = await create().unwrap(); if (active.current) setCreated(result); }
    catch (reason) {
      // A competing tab or a lost response may already have created this draft.
      try { const latest = await retry().unwrap(); const existing = summarizeReports(latest).draft; if (existing) { if (active.current) setCreated(existing); return; } } catch { /* Keep the creation error available for retry. */ }
      if (active.current) setFailure(mutationError(reason, 'create'));
    } finally { locked.current = false; if (active.current) setBusy(false); }
  }
  if (!draft && (loading || (!reports && !error))) return <QueryLoading label="Проверяем текущий черновик…" />;
  if (!draft && error) return <QueryError title="Не удалось проверить текущий черновик" error={error} retry={() => void retry()} busy={refreshing} />;
  return <section className="current-code-word home-draft-card workspace-card" aria-label="Текущее кодовое слово">
    {draft ? <CurrentDraft key={draft.id} draft={draft} /> : <><h2>Текущее кодовое слово</h2><Button disabled={busy || refreshing} onClick={() => void getWord()}>{busy ? 'Получаем кодовое слово…' : 'Получить кодовое слово'}</Button></>}
    {failure && <p className="notice error" role="alert">{failure}</p>}
  </section>;
}
