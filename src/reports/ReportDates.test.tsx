import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ReportDates } from './ReportDates';
import { formatDateTime, formatReportInterval } from '@/lib/format';
const createdAt = '2026-11-15T12:00:00Z';
const submittedAt = '2026-11-16T13:30:00Z';
describe('compact report dates', () => {
  it('formats valid timestamps with hours/minutes in the browser local timezone', () => {
    const expected = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(createdAt));
    expect(formatDateTime(createdAt)).toBe(expected); expect(formatDateTime('2026-11-15T15:00:00+03:00')).toBe(expected);
    render(<ReportDates createdAt={createdAt} submittedAt={submittedAt} showInterval />);
    expect(screen.getByText('Получено КС').nextElementSibling).toHaveTextContent(expected); expect(screen.getByText('Получено КС').nextElementSibling).toHaveAttribute('datetime', createdAt);
    expect(screen.getByText('Отправлен')).toBeInTheDocument(); expect(screen.getByText('1 д 1 ч 30 мин')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/подозритель/i);
  });
  it.each([null, undefined, '', 'invalid', '2026-02-30T12:00:00Z', '2026-13-01T00:00:00Z', '2026-11-15T24:00:00Z', '1'])('hides missing or invalid dates %s', value => {
    expect(formatDateTime(value)).toBeNull(); const { container } = render(<ReportDates createdAt={value} submittedAt={value} showInterval />); expect(container).toBeEmptyDOMElement();
  });
  it('shows the actual creation date without inventing a submission or interval', () => {
    render(<ReportDates createdAt={createdAt} submittedAt={null} showInterval />); expect(screen.getByText('Получено КС')).toBeInTheDocument(); expect(screen.queryByText('Отправлен')).not.toBeInTheDocument(); expect(screen.queryByText('До отправки')).not.toBeInTheDocument();
  });
  it('uses an existing submittedAt even if creation is missing', () => {
    render(<ReportDates submittedAt={submittedAt} showInterval />); expect(screen.getByText('Отправлен')).toBeInTheDocument(); expect(screen.queryByText('Получено КС')).not.toBeInTheDocument(); expect(screen.queryByText('До отправки')).not.toBeInTheDocument();
  });
  it.each([
    ['2026-11-15T12:00:30Z', 'менее 1 мин'], ['2026-11-15T12:01:00Z', '1 мин'], ['2026-11-15T13:00:00Z', '1 ч'], ['2026-11-16T12:00:00Z', '1 д'], ['2026-11-15T11:00:00Z', null],
  ])('calculates the elapsed interval ending at %s', (end, expected) => expect(formatReportInterval(createdAt, end)).toBe(expected));
  it('does not calculate intervals for invalid or missing dates', () => { expect(formatReportInterval(null, submittedAt)).toBeNull(); expect(formatReportInterval(createdAt, 'bad')).toBeNull(); });
});
