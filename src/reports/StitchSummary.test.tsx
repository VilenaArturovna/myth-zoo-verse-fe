import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StitchSummary } from './StitchSummary';
describe('shared read-only stitch summary', () => {
  it('shows only positive stitch kinds, leaving the normalized total unchanged', () => {
    render(<StitchSummary total={123} values={{ crosses: 100, halfCrosses: 0, petits: 3, beads: 0, backstitch: 5 }} />);
    expect(screen.getByText('123')).toBeInTheDocument(); expect(screen.getAllByRole('listitem')).toHaveLength(3);
    for (const text of ['Крестики: 100', 'Петит: 3', 'Бэкстич: 5']) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText(/Полукрестики|Бисер/)).not.toBeInTheDocument();
  });
  it.each([{ crosses: 0, halfCrosses: 0 }, {}, { crosses: -1, beads: Number.NaN }])('keeps the total visible without empty chips: %j', values => {
    render(<StitchSummary total={0} values={values} />); expect(screen.getByText('0')).toBeInTheDocument(); expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
