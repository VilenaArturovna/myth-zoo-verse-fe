import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { secondsRemaining, timerText } from './model';

export function useReviewTime(expiresAt: string) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const interval = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', update); window.removeEventListener('focus', update); };
  }, [expiresAt]);
  return secondsRemaining(expiresAt, now);
}
export function ReviewTimer({ seconds }: { seconds: number }) {
  return <div className={`review-timer ${seconds === 0 ? 'timer-expired' : ''}`}><Clock3 size={18} aria-hidden="true" /><strong role="timer" aria-label="Оставшееся время проверки">{timerText(seconds)}</strong></div>;
}
