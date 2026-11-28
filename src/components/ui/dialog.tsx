import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './button';

export function Dialog({ title, children, onClose, busy = false, className = '' }: { title: string; children: ReactNode; onClose: () => void; busy?: boolean; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} aria-label={title} className={`app-dialog ${className}`} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="dialog-heading"><h2>{title}</h2><Button type="button" variant="ghost" disabled={busy} aria-label="Закрыть диалог" onClick={onClose}>Закрыть</Button></div>{children}
  </dialog>;
}
