import { Link } from 'react-router';
import { formatNumber } from '@/lib/format';
import './StatCard.css';

interface StatCardProps {
  title: string;
  value: number | null;
  caption: string;
  theme: 'neutral' | 'lavender';
  to?: string;
}

export function StatCard({ title, value, caption, theme, to }: StatCardProps) {
  const content = <>
    <h2 className="stat-card-title">{title}</h2>
    <p className="stat-card-value">{value === null ? '—' : formatNumber(value).replaceAll('\u00a0', ' ')}</p>
    <p className="stat-card-caption">{caption}</p>
    <img className="stat-card-sprig" src={`/images/watercolor/lavender-${theme === 'neutral' ? 'left' : 'right'}.webp`} width={88} height={44} alt="" aria-hidden="true" loading="lazy" decoding="async" />
  </>;
  return to
    ? <Link className="stat-card" data-theme={theme} to={to}>{content}</Link>
    : <article className="stat-card" data-theme={theme}>{content}</article>;
}
