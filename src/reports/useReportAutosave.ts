import { useCallback, useEffect, useRef, useState } from 'react';
import { initialForm, parseContent, type ReportContent, type ReportForm } from './editorModel';
import type { ReportDetail } from './types';

export function useReportAutosave(report: ReportDetail, save: (content: ReportContent) => Promise<unknown>) {
  const [form, setForm] = useState(() => initialForm(report));
  const latest = useRef(form);
  const saved = useRef(JSON.stringify(parseContent(form)));
  const saveRef = useRef(save); saveRef.current = save;
  const active = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flight = useRef<Promise<void> | null>(null);
  const [status, setStatus] = useState<'saved' | 'waiting' | 'saving' | 'error'>('saved');
  const [error, setError] = useState<unknown>(null);
  const [dirty, setDirty] = useState(false);

  const flush = useCallback((): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    if (flight.current) return flight.current;
    const work = async () => {
      while (active.current) {
        const content = parseContent(latest.current);
        if (!content) throw new Error('Invalid stitch values');
        const signature = JSON.stringify(content);
        if (signature === saved.current) { setDirty(false); setStatus('saved'); return; }
        setStatus('saving'); setError(null);
        await saveRef.current(content);
        if (!active.current) return;
        saved.current = signature;
        // Never replace local form values with the response to an older snapshot.
        const current = parseContent(latest.current);
        const pending = !current || JSON.stringify(current) !== saved.current;
        setDirty(pending);
        if (!pending) { setStatus('saved'); return; }
      }
    };
    flight.current = work().catch((failure: unknown) => {
      if (active.current) { setStatus('error'); setError(failure); }
      throw failure;
    }).finally(() => { flight.current = null; });
    return flight.current;
  }, []);

  function change(name: keyof ReportForm, value: string) {
    const next = { ...latest.current, [name]: value };
    latest.current = next; setForm(next);
    const content = parseContent(next);
    const pending = !!flight.current || !content || JSON.stringify(content) !== saved.current;
    setDirty(pending); setStatus(flight.current ? 'saving' : pending ? 'waiting' : 'saved'); setError(null);
    if (timer.current) clearTimeout(timer.current);
    if (pending && content) timer.current = setTimeout(() => { void flush().catch(() => {}); }, 650);
  }
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; if (timer.current) clearTimeout(timer.current); };
  }, []);
  return { form, change, flush, dirty, status, error, getContent: () => parseContent(latest.current) };
}
