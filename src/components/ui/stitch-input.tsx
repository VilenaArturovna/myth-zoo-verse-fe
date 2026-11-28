import type { ComponentProps } from 'react';
import { Input } from './input';

export function StitchInput({ value, onValueChange, ...props }: Omit<ComponentProps<typeof Input>, 'onChange' | 'value'> & { value: string; onValueChange: (value: string) => void }) {
  return <Input {...props} type="text" inputMode="numeric" pattern="[0-9]*" value={value}
    onFocus={event => { if (event.currentTarget.value === '0') event.currentTarget.select(); }}
    onBlur={() => { if (value === '') onValueChange('0'); }}
    onChange={event => { const next = event.target.value; if (/^\d*$/.test(next) && (next === '' || Number.isSafeInteger(Number(next)))) onValueChange(next); }} />;
}
