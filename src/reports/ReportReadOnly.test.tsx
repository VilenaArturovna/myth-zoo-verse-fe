import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReportReadOnly } from './ReportReadOnly';
import { detail, report } from '@/pages/__tests__/fixtures';
vi.mock('./PhotoField', () => ({ PhotoField: ({ type }: { type: string }) => <p>Фото {type}</p> }));
describe('own report viewing', () => {
  it('keeps comments and photos without inventing a missing submission date', () => {
    render(<ReportReadOnly report={{ ...detail(report('pending')), submittedAt: null, userComment: 'Комментарий автора', reviewerComment: 'Предыдущее замечание' }} />);
    expect(screen.getByText('Комментарий автора')).toBeInTheDocument(); expect(screen.queryByText('Предыдущее замечание')).not.toBeInTheDocument();
    expect(screen.getByText('Фото start')).toBeInTheDocument(); expect(screen.getByText('Фото finish')).toBeInTheDocument();
    expect(screen.queryByText('Отправлен')).not.toBeInTheDocument(); expect(screen.getByText('Получено КС')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /Скопировать/ })).not.toBeInTheDocument();
  });
  it.each(['pending', 'inReview', 'approved'] as const)('shows %s without copying or editing and uses shared stitch chips', status => {
    const value = { ...detail(report(status)), crosses: 100, halfCrosses: 0, petits: 15, beads: 0, backstitch: 20, submittedAt: '2026-11-15T13:00:00Z', reviewerComment: 'Историческая причина' };
    render(<ReportReadOnly report={value} />);
    expect(screen.getByText(value.codeWord)).toBeInTheDocument(); expect(screen.getByText('Отправлен').nextElementSibling).toHaveAttribute('datetime', value.submittedAt); expect(screen.queryByRole('button', { name: /Скопировать/ })).not.toBeInTheDocument();
    const stitches = screen.getByRole('region', { name: 'Стежки' }); expect(stitches).toHaveClass('workspace-card'); expect(within(stitches).getByText('250')).toBeInTheDocument();
    const chips = within(stitches).getByRole('list', { name: 'Стежки по видам' }); expect(chips).toHaveClass('review-stitch-chips'); expect(within(chips).getAllByRole('listitem')).toHaveLength(3);
    for (const text of ['Крестики: 100', 'Петит: 15', 'Бэкстич: 20']) expect(within(chips).getByText(text)).toBeInTheDocument();
    expect(screen.queryByText('Полукрестики: 0')).not.toBeInTheDocument(); expect(screen.queryByText('Бисер: 0')).not.toBeInTheDocument(); expect(stitches.querySelector('dl')).toBeNull(); expect(screen.queryByText('Историческая причина')).not.toBeInTheDocument(); expect(screen.queryByRole('table')).not.toBeInTheDocument(); expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    for (const card of document.querySelectorAll('.report-editor > .editor-section')) expect(card).toHaveClass('workspace-card');
  });
});
