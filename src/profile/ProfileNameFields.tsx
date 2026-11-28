import { Input } from '@/components/ui/input';
import type { ProfileNames } from './model';
export function ProfileNameFields({ values, errors, onChange }: { values: ProfileNames; errors: ProfileNames; onChange: (values: ProfileNames) => void }) {
  return <>{(['firstName', 'username'] as const).map(name => <div className="field" key={name}>
    <label htmlFor={name}>{name === 'firstName' ? 'Имя' : 'Никнейм'}</label>
    <Input id={name} name={name} required value={values[name]} autoComplete={name === 'firstName' ? 'given-name' : 'username'}
      minLength={name === 'firstName' ? 1 : 3} maxLength={name === 'firstName' ? 50 : 30} autoCapitalize={name === 'username' ? 'none' : undefined}
      aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined}
      onChange={event => onChange({ ...values, [name]: event.target.value })} />
    {errors[name] && <p id={`${name}-error`} className="field-error" role="alert">{errors[name]}</p>}
  </div>)}</>;
}
