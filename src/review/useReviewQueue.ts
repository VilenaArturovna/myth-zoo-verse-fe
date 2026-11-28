import { useCallback, useEffect, useRef, useState } from 'react';
import { useNextReviewMutation, useReviewDecisionMutation } from './api';
import { ambiguousDecision, errorStatus, reviewError, secondsRemaining, type ReviewAction, type ReviewReport } from './model';

type Phase = 'loading' | 'assigned' | 'empty' | 'acting' | 'reconciling' | 'error';
export function useReviewQueue() {
  const [getNext] = useNextReviewMutation();
  const [decide] = useReviewDecisionMutation();
  const [{ assignment, phase }, setQueue] = useState<{ assignment: ReviewReport | null; phase: Phase }>({ assignment: null, phase: 'loading' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const current = useRef<ReviewReport | null>(null);
  const active = useRef(true);
  const locked = useRef(false);
  const readFlight = useRef<Promise<void> | null>(null);

  const read = useCallback((recovery = false): Promise<void> => {
    if (readFlight.current) return readFlight.current;
    if (active.current) { setQueue(previous => ({ ...previous, phase: recovery ? 'reconciling' : 'loading' })); setError(''); }
    readFlight.current = (async () => {
      try {
        const result = await getNext().unwrap();
        if (!active.current) return;
        if (result === undefined) throw new Error('Missing review response');
        current.current = result;
        setQueue({ assignment: result, phase: result === null ? 'empty' : 'assigned' });
        setUncertain(false);
      } catch (failure) {
        if (active.current) { setError(reviewError(failure)); setQueue(previous => ({ ...previous, phase: 'error' })); setUncertain(true); }
      }
    })().finally(() => { readFlight.current = null; });
    return readFlight.current;
  }, [getNext]);

  const load = useCallback(async () => {
    if (locked.current) return;
    locked.current = true;
    try { await read(!!current.current); }
    finally { locked.current = false; }
  }, [read]);
  useEffect(() => {
    active.current = true;
    void load();
    return () => { active.current = false; };
  }, [load]);

  async function perform(action: ReviewAction, comment = '') {
    const report = current.current;
    if (locked.current || !report || uncertain) return;
    if (secondsRemaining(report.reviewExpiresAt) === 0) { setNotice('Время проверки истекло. Получите следующее назначение.'); return; }
    if (action === 'reject' && !comment.trim()) { setError('Укажите причину отклонения.'); return; }
    locked.current = true; setQueue(previous => ({ ...previous, phase: 'acting' })); setError(''); setNotice('');
    try {
      await decide({ id: report.id, reviewAssignmentId: report.reviewAssignmentId, action, ...(action === 'reject' ? { reviewerComment: comment } : {}) }).unwrap();
      if (!active.current) return;
      setNotice(action === 'approve' ? 'Отчёт подтверждён.' : action === 'reject' ? 'Отчёт отклонён.' : 'Отчёт пропущен.');
      // The previous assignment is no longer actionable even if loading the next one fails.
      current.current = null; setQueue({ assignment: null, phase: 'loading' });
      await read();
    } catch (failure) {
      if (!active.current) return;
      const status = errorStatus(failure);
      if (ambiguousDecision(failure) || status === 409 || status === 404) {
        setUncertain(true);
        setNotice(ambiguousDecision(failure)
          ? 'Результат предыдущего действия не подтверждён. Решение автоматически не повторяется.'
          : 'Предыдущее назначение завершено, истекло или изменилось. Используйте только актуальное назначение.');
        await read(true);
      } else {
        setError(reviewError(failure)); setQueue(previous => ({ ...previous, phase: 'assigned' }));
        if (status === 403 || status === 401) setUncertain(true);
      }
    } finally { locked.current = false; }
  }
  return { assignment, phase, error, notice, uncertain, load, perform, busy: ['loading', 'acting', 'reconciling'].includes(phase) };
}
