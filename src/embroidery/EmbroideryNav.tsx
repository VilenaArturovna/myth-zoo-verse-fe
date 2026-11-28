import { NavLink } from 'react-router';
import { useAppSelector } from '@/app/hooks';
export function EmbroideryNav() {
  const signedIn = useAppSelector(state => !!state.auth?.user);
  return <nav className="embroidery-nav" aria-label="Разделы дневника вышивки">
    {signedIn && <NavLink to="/embroidery/my">Мои вышивки</NavLink>}
    <NavLink to="/embroidery/catalog">Общий каталог</NavLink>
    {signedIn && <NavLink to="/embroidery/statistics">Статистика</NavLink>}
  </nav>;
}
