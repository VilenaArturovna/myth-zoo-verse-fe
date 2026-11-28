import { useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CodeWord({ word, copyable = true, embedded = false }: { word: string; copyable?: boolean; embedded?: boolean }) {
  const [message, setMessage] = useState('');
  async function copy() {
    try { await navigator.clipboard.writeText(word); setMessage('Кодовое слово скопировано'); }
    catch { setMessage('Не удалось скопировать. Выделите слово и скопируйте вручную.'); }
  }
  return <section className={`code-word ${embedded ? '' : 'editor-section workspace-card'}`} aria-label="Кодовое слово"><div><h2>Кодовое слово</h2><div className="code-word-inline"><p className="code-word-value">{word}</p>{copyable && <Button variant="ghost" type="button" aria-label="Скопировать кодовое слово" title="Скопировать кодовое слово" onClick={() => void copy()}><Copy aria-hidden="true" /></Button>}</div></div>{copyable && message && <p className="field-hint" role="status">{message}</p>}</section>;
}
