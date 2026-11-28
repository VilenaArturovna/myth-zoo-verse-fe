import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ReportCard } from './ReportCard';
import { detail, report } from '@/pages/__tests__/fixtures';
import type { ReportStatus, ReportSummary } from './types';
const mocks = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('./api', () => ({ useReportQuery: mocks.query }));
const createdAt = '2026-11-15T12:00:00Z', submittedAt = '2026-11-15T14:15:00Z', approvedAt = '2026-11-16T12:00:00Z';
beforeEach(() => vi.clearAllMocks());
function mount(summary: ReportSummary) {
  return render(<MemoryRouter><Routes><Route path="/" element={<ReportCard report={summary} />} /><Route path="/reports/:id" element={<p>Открытый отчёт</p>} /></Routes></MemoryRouter>);
}
describe('compact own-report cards', () => {
  it.each(['draft', 'pending', 'inReview', 'rejected', 'approved'] as const)('uses the actual available dates and current %s status', (status: ReportStatus) => {
    const summary = report(status); mocks.query.mockReturnValue({ data: { ...detail(summary), createdAt, submittedAt, approvedAt, reviewerComment: 'Историческая причина' } }); mount(summary);
    const card = screen.getByRole('article'); expect(card).toHaveClass('workspace-card'); expect(within(card).getByRole('heading', { name: summary.codeWord })).toBeInTheDocument(); expect(screen.getByText('250 крестиков')).toBeInTheDocument();
    expect(screen.getByText('Получено КС')).toBeInTheDocument(); expect(card.querySelectorAll('time')).toHaveLength(status === 'draft' ? 1 : status === 'approved' ? 3 : 2);
    if (status === 'draft') expect(screen.queryByText('Отправлен')).not.toBeInTheDocument(); else expect(screen.getByText('Отправлен')).toBeInTheDocument();
    expect(screen.queryByText('нормализованных стежков')).not.toBeInTheDocument(); expect(screen.queryByText('Кодовое слово')).not.toBeInTheDocument(); expect(mocks.query).toHaveBeenCalledWith(summary.id); if (status === 'rejected') expect(screen.getByText('Историческая причина')).toBeInTheDocument(); else expect(screen.queryByText('Историческая причина')).not.toBeInTheDocument();
  });
  it('does not manufacture missing or invalid dates', () => {
    mocks.query.mockReturnValue({ data: { ...detail(report('pending')), createdAt: 'bad', submittedAt: null, approvedAt: null } }); mount(report('pending')); expect(document.querySelector('time')).toBeNull(); expect(screen.queryByLabelText('Даты отчёта')).not.toBeInTheDocument();
  });
  it('prefers list metadata if it was provided and retains the open action', () => {
    const summary = { ...report('pending', 'current'), createdAt, submittedAt }; mocks.query.mockReturnValue({}); mount(summary);
    expect(screen.getByText('Отправлен').nextElementSibling).toHaveAttribute('datetime', submittedAt); fireEvent.click(screen.getByRole('link', { name: 'Посмотреть отчёт' })); expect(screen.getByText('Открытый отчёт')).toBeInTheDocument();
  });
});
