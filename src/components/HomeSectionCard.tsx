import { useId } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';

interface HomeSectionCardProps {
  title: string;
  description: string;
  theme: 'lavender' | 'sage' | 'peach' | 'neutral';
  illustration?: string;
  to?: string;
  comingSoon?: boolean;
}

export function HomeSectionCard({ title, description, theme, illustration, to, comingSoon = false }: HomeSectionCardProps) {
  const titleId = useId();
  const className = `home-section-card section-${theme}`;
  const content = <>
    {comingSoon && <span className="coming-soon">Скоро</span>}
    {illustration && <img className="home-section-illustration" src={illustration} width={128} height={128} alt="" aria-hidden="true" loading="lazy" decoding="async" />}
    <div className="home-section-copy"><h3 id={titleId}>{title}</h3><p>{description}</p></div>
    {to && <ArrowRight className="section-arrow" size={18} aria-hidden="true" />}
  </>;
  return to
    ? <Link to={to} className={className} data-illustrated={!!illustration} data-coming-soon={comingSoon} aria-labelledby={titleId}>{content}</Link>
    : <article className={className} data-illustrated={!!illustration} data-coming-soon={comingSoon}>{content}</article>;
}
