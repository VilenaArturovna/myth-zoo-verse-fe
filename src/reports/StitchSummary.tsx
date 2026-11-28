import { formatNumber, pluralizeRu } from '@/lib/format';
import { stitchFields, type StitchField } from './editorModel';

export function StitchSummary({ total, values }: { total: number; values: Partial<Record<StitchField, number>> }) {
  const positive = stitchFields.filter(({ name }) => typeof values[name] === 'number' && Number.isFinite(values[name]) && values[name]! > 0);
  return <>
    <p className="review-stitches-total"><strong>{formatNumber(total)}</strong><span>{pluralizeRu(total, ['крестик', 'крестика', 'крестиков'])}</span></p>
    {positive.length > 0 && <ul className="review-stitch-chips" aria-label="Стежки по видам">{positive.map(({ name, label }) => <li key={name}>{name === 'backstitch' ? 'Бэкстич' : label}: {formatNumber(values[name] ?? 0)}</li>)}</ul>}
  </>;
}
