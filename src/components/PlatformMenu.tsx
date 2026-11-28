import { Link, useLocation } from 'react-router';
import { BookOpen, ChevronDown, Flower2, House } from 'lucide-react';
import { Button } from './ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';

export function PlatformMenu({ buttonClassName = '', menuClassName = '' }: { buttonClassName?: string; menuClassName?: string }) {
  const { pathname } = useLocation();
  return <DropdownMenu modal={false}>
    <DropdownMenuTrigger asChild><Button variant="ghost" className={buttonClassName} aria-current={pathname === '/' ? 'page' : undefined}><House aria-hidden="true" />Платформа<ChevronDown className="platform-chevron" aria-hidden="true" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent className={`platform-menu ${menuClassName}`} align="start">
      <DropdownMenuItem asChild><Link to="/"><House aria-hidden="true" /><span>Главная</span></Link></DropdownMenuItem>
      <DropdownMenuItem disabled><Flower2 aria-hidden="true" /><span>Цветочный бутик</span><span className="platform-menu-soon">Скоро</span></DropdownMenuItem>
      <DropdownMenuItem disabled><BookOpen aria-hidden="true" /><span>Каталог вышивок</span><span className="platform-menu-soon">Скоро</span></DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
