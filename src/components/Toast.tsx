import { useEffect, useState } from 'react';

const eventName = 'platform:toast';
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent<string>(eventName, { detail: message }));
}

export function Toaster() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const show = (event: Event) => {
      clearTimeout(timeout);
      setMessage((event as CustomEvent<string>).detail);
      timeout = setTimeout(() => setMessage(''), 4000);
    };
    window.addEventListener(eventName, show);
    return () => { window.removeEventListener(eventName, show); clearTimeout(timeout); };
  }, []);
  return <div className="platform-toast" role="status" aria-live="polite" aria-atomic="true">{message && <p>{message}</p>}</div>;
}
