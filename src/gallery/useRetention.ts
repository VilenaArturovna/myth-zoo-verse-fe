import { useEffect, useState } from 'react';
import { retentionEnd } from './model';

export function useRetention(approvedAt: string) {
  const [now, setNow] = useState(Date.now);
  const end = retentionEnd(approvedAt);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setTimeout(update, Math.max(0, end - Date.now()));
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', update); window.removeEventListener('focus', update); };
  }, [end]);
  return !Number.isFinite(end) || now >= end;
}
