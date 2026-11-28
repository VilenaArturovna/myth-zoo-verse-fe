import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { Button } from '@/components/ui/button';

export function UnsavedChanges({ when }: { when: boolean }) {
  const blocker = useBlocker(when);
  useEffect(() => {
    if (!when) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [when]);
  if (blocker.state !== 'blocked') return null;
  return <div className="unsaved-overlay"><section className="unsaved-dialog" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" aria-describedby="unsaved-description"><h2 id="unsaved-title">Есть несохранённые изменения</h2><p id="unsaved-description">Если уйти сейчас, последние изменения или выбранная фотография могут не сохраниться.</p><div className="profile-actions"><Button type="button" autoFocus onClick={() => blocker.reset()}>Остаться</Button><Button type="button" variant="outline" onClick={() => blocker.proceed()}>Уйти без сохранения</Button></div></section></div>;
}
