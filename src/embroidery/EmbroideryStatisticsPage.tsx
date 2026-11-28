import { Link } from 'react-router';
import { StatisticsPanel } from './StatisticsPanel';
import './embroidery.css';
export default function EmbroideryStatisticsPage() {
  return <section className="page-section embroidery-page embroidery-project-page"><Link to="/embroidery/my" className="muted">← Мои вышивки</Link><h1 className="page-title">Моя статистика вышивки</h1><p className="field-hint">Крестики учитываются только для количественных проектов. Процентные проекты не складываются с ними.</p><StatisticsPanel /></section>;
}
